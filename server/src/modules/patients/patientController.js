import crypto from "node:crypto";
import bcrypt from "bcryptjs";

import Patient from "./patientModel.js";
import PatientCounter from "./patientCounterModel.js";
import ActivationToken from "./activationTokenModel.js";
import User from "../users/userModel.js";
import { buildTenantFilter } from "../../middleware/tenantScope.js";
import { httpError } from "../../utils/httpError.js";
import { writeAuditLog } from "../../utils/audit.js";

/** ── Helpers ─────────────────────────────────────────────── */

const nextMrn = async (hospitalId) => {
  const counter = await PatientCounter.findOneAndUpdate(
    { hospitalId },
    { $inc: { sequence: 1 } },
    { returnDocument: "after", upsert: true, setDefaultsOnInsert: true }
  );
  return `MRN-${String(counter.sequence).padStart(7, "0")}`;
};

const patientFilter = (req, additional = {}) => {
  if (req.user.role === "PATIENT") {
    return { ...additional, userId: req.user._id, hospitalId: req.user.hospitalId };
  }
  return buildTenantFilter(req.user, additional);
};

const hashToken = (token) => crypto.createHash("sha256").update(token).digest("hex");

/** Allowed patient self-update fields. */
const PATIENT_SELF_UPDATE = ["phone", "email", "address", "emergencyContact"];

/** Activation token lifespan: 48 hours. */
const ACTIVATION_TTL_MS = 48 * 60 * 60 * 1000;

/** Max allowed failed activation attempts before lockout. */
const MAX_ACTIVATION_ATTEMPTS = 10;

/** ── Standard patient CRUD ───────────────────────────────── */

export const createPatient = async (req, res, next) => {
  try {
    const hospitalId = req.user.hospitalId;
    if (!hospitalId) {
      throw httpError(400, "Hospital assignment is required");
    }
    // Prevent client-supplied internal fields from overriding server-assigned values.
    const {
      userId: _userId,
      hospitalId: _hospitalId,
      mrn: _mrn,
      provisionAccount,
      ...patientDetails
    } = req.body;

    const patient = await Patient.create({
      ...patientDetails,
      hospitalId,
      mrn: await nextMrn(hospitalId),
    });

    await writeAuditLog(req, {
      hospitalId,
      action: "PATIENT_REGISTERED",
      resource: "Patient",
      resourceId: patient._id,
      description: "Registered patient",
      metadata: { mrn: patient.mrn },
    });

    let activation = null;
    if (provisionAccount) {
      if (!patient.email || typeof patient.email !== "string" || !patient.email.trim()) {
        throw httpError(400, "Patient email address is required to provision portal account");
      }
      const normalizedEmail = patient.email.trim().toLowerCase();
      const conflict = await User.findOne({ email: normalizedEmail });
      if (conflict) {
        throw httpError(409, "An account with this email already exists");
      }

      const placeholderPassword = crypto.randomBytes(32).toString("hex");
      const hashedPlaceholder = await bcrypt.hash(placeholderPassword, 12);

      const user = await User.create({
        name: `${patient.firstName} ${patient.lastName || ""}`.trim(),
        email: normalizedEmail,
        password: hashedPlaceholder,
        phone: patient.phone || null,
        role: "PATIENT",
        hospitalId: patient.hospitalId,
        isActive: false,
      });

      patient.userId = user._id;
      await patient.save();

      const rawToken = crypto.randomBytes(32).toString("hex");
      const tokenHash = hashToken(rawToken);

      await ActivationToken.create({
        userId: user._id,
        hospitalId: patient.hospitalId,
        tokenHash,
        expiresAt: new Date(Date.now() + ACTIVATION_TTL_MS),
      });

      await writeAuditLog(req, {
        hospitalId: patient.hospitalId,
        action: "PATIENT_ACCOUNT_PROVISIONED",
        resource: "Patient",
        resourceId: patient._id,
        description: "Portal account provisioned during registration",
        metadata: { email: normalizedEmail },
      });

      const isDevelopment = process.env.NODE_ENV !== "production";
      activation = {
        userId: user._id,
        email: normalizedEmail,
        expiresAt: new Date(Date.now() + ACTIVATION_TTL_MS).toISOString(),
      };

      if (isDevelopment) {
        activation.activationToken = rawToken;
      }
    }

    res.status(201).json({
      success: true,
      message: provisionAccount
        ? "Patient registered and portal account provisioned"
        : "Patient registered",
      data: { patient, activation },
    });
  } catch (error) {
    next(error);
  }
};

export const listPatients = async (req, res, next) => {
  try {
    const query = String(req.query.search || "").trim();
    const expression = query ? new RegExp(query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i") : null;
    const search = expression
      ? {
          $or: [
            { firstName: expression },
            { lastName: expression },
            { phone: expression },
            { mrn: expression },
          ],
        }
      : {};
    const patients = await Patient.find(patientFilter(req, search))
      .sort({ createdAt: -1 })
      .limit(100);
    res.json({ success: true, data: { patients } });
  } catch (error) {
    next(error);
  }
};

export const getPatient = async (req, res, next) => {
  try {
    const patient = await Patient.findOne(patientFilter(req, { _id: req.params.id }));
    if (!patient) {
      throw httpError(404, "Patient not found");
    }
    res.json({ success: true, data: { patient } });
  } catch (error) {
    next(error);
  }
};

export const updatePatient = async (req, res, next) => {
  try {
    const blocked = ["hospitalId", "mrn", "userId"];
    if (Object.keys(req.body).some((key) => blocked.includes(key))) {
      throw httpError(400, "Hospital, MRN and account link cannot be changed here");
    }
    const patient = await Patient.findOneAndUpdate(
      patientFilter(req, { _id: req.params.id }),
      req.body,
      { returnDocument: "after", runValidators: true }
    );
    if (!patient) {
      throw httpError(404, "Patient not found");
    }
    await writeAuditLog(req, {
      hospitalId: patient.hospitalId,
      action: "PATIENT_UPDATED",
      resource: "Patient",
      resourceId: patient._id,
      description: "Updated patient demographics",
    });
    res.json({ success: true, message: "Patient updated", data: { patient } });
  } catch (error) {
    next(error);
  }
};

export const linkPatientAccount = async (req, res, next) => {
  try {
    if (!req.body.userId) {
      throw httpError(400, "Patient user ID is required");
    }
    const patient = await Patient.findOne(buildTenantFilter(req.user, { _id: req.params.id }));
    if (!patient) {
      throw httpError(404, "Patient not found");
    }

    if (patient.userId && String(patient.userId) !== String(req.body.userId)) {
      throw httpError(409, "Patient is already linked to a different account");
    }

    const user = await User.findOne({
      _id: req.body.userId,
      hospitalId: patient.hospitalId,
      role: "PATIENT",
      isActive: true,
    });
    if (!user) {
      throw httpError(400, "Active Patient account for this hospital is required");
    }

    const conflict = await Patient.findOne({
      userId: user._id,
      _id: { $ne: patient._id },
    });
    if (conflict) {
      throw httpError(409, "This account is already linked to another patient profile");
    }

    patient.userId = user._id;
    await patient.save();
    await writeAuditLog(req, {
      hospitalId: patient.hospitalId,
      action: "PATIENT_ACCOUNT_LINKED",
      resource: "Patient",
      resourceId: patient._id,
      description: "Linked portal account",
    });
    res.json({ success: true, message: "Patient account linked", data: { patient } });
  } catch (error) {
    next(error);
  }
};

/** ── Patient self-service ────────────────────────────────── */

/**
 * GET /api/v1/patients/me
 *
 * Returns the authenticated PATIENT user's own patient record.
 * The patient identity is derived strictly from req.user — never from
 * any client-supplied ID.
 */
export const getPatientMe = async (req, res, next) => {
  try {
    const patient = await Patient.findOne({
      userId: req.user._id,
      hospitalId: req.user.hospitalId,
    });
    if (!patient) {
      throw httpError(404, "Patient record not found for this account");
    }
    res.json({ success: true, data: { patient } });
  } catch (error) {
    next(error);
  }
};

/**
 * PATCH /api/v1/patients/me
 *
 * Allows the authenticated PATIENT to update permitted demographic fields only.
 * Blocked fields: hospitalId, mrn, userId, firstName, lastName, dateOfBirth,
 * gender, bloodGroup, isActive.
 */
export const updatePatientMe = async (req, res, next) => {
  try {
    const disallowed = Object.keys(req.body).filter((key) => !PATIENT_SELF_UPDATE.includes(key));
    if (disallowed.length > 0) {
      throw httpError(400, `Fields cannot be changed by patient: ${disallowed.join(", ")}`);
    }
    const patient = await Patient.findOneAndUpdate(
      { userId: req.user._id, hospitalId: req.user.hospitalId },
      req.body,
      { returnDocument: "after", runValidators: true }
    );
    if (!patient) {
      throw httpError(404, "Patient record not found for this account");
    }
    await writeAuditLog(req, {
      hospitalId: patient.hospitalId,
      action: "PATIENT_SELF_UPDATED",
      resource: "Patient",
      resourceId: patient._id,
      description: "Patient updated own demographics",
    });
    res.json({ success: true, message: "Profile updated", data: { patient } });
  } catch (error) {
    next(error);
  }
};

/** ── Patient account provisioning ───────────────────────── */

/**
 * POST /api/v1/patients/:id/provision
 *
 * Hospital Admin or Receptionist provisions a PATIENT portal account for an
 * existing, unlinked patient record.
 *
 * Steps:
 *   1. Verify the patient record exists in this hospital tenant.
 *   2. Verify the patient record does not already have a linked account.
 *   3. Verify no active PATIENT User account shares the same email.
 *   4. Create an inactive PATIENT User account.
 *   5. Link the User to the Patient record.
 *   6. Generate a cryptographically secure activation token.
 *   7. Store only the SHA-256 hash.
 *   8. Return the token ONLY in development (never in production responses).
 *
 * The account is created with isActive: false. The patient must activate it
 * through the activation endpoint before they can log in.
 */
export const provisionPatientAccount = async (req, res, next) => {
  try {
    const { email } = req.body;

    if (typeof email !== "string" || !email.trim()) {
      throw httpError(400, "Patient email address is required for portal access");
    }

    const normalizedEmail = email.trim().toLowerCase();

    // 1. Locate the patient record (tenant-scoped).
    const patient = await Patient.findOne(
      buildTenantFilter(req.user, { _id: req.params.id, isActive: true })
    );
    if (!patient) {
      throw httpError(404, "Active patient not found");
    }

    // 2. Already has a linked account — idempotent guard.
    if (patient.userId) {
      const existingUser = await User.findById(patient.userId);
      if (existingUser) {
        throw httpError(409, "Patient already has a linked portal account");
      }
      // userId references a deleted user — clean up and re-provision.
      patient.userId = null;
      await patient.save();
    }

    // 3. Guard against email collision across the entire platform.
    const conflict = await User.findOne({ email: normalizedEmail });
    if (conflict) {
      throw httpError(409, "An account with this email already exists");
    }

    // 4. Create PATIENT User with a random placeholder password.
    //    The account is inactive until the patient activates it.
    const placeholderPassword = crypto.randomBytes(32).toString("hex");
    const hashedPlaceholder = await bcrypt.hash(placeholderPassword, 12);

    const user = await User.create({
      name: `${patient.firstName} ${patient.lastName || ""}`.trim(),
      email: normalizedEmail,
      password: hashedPlaceholder,
      phone: patient.phone || null,
      role: "PATIENT",
      hospitalId: patient.hospitalId,
      isActive: false, // Inactive until activation is complete.
    });

    // 5. Link the new User to the Patient record.
    patient.userId = user._id;
    await patient.save();

    // 6. Remove any stale activation tokens for this user (defensive cleanup).
    await ActivationToken.deleteMany({ userId: user._id });

    // 7. Generate activation token: 32 random bytes → 64-char hex string.
    const rawToken = crypto.randomBytes(32).toString("hex");
    const tokenHash = hashToken(rawToken);

    await ActivationToken.create({
      userId: user._id,
      hospitalId: patient.hospitalId,
      tokenHash,
      expiresAt: new Date(Date.now() + ACTIVATION_TTL_MS),
    });

    await writeAuditLog(req, {
      hospitalId: patient.hospitalId,
      action: "PATIENT_ACCOUNT_PROVISIONED",
      resource: "Patient",
      resourceId: patient._id,
      description: "Portal account provisioned",
      metadata: { email: normalizedEmail },
    });

    // 8. In production: would trigger email/SMS delivery.
    //    No real email provider is configured; return activation details only
    //    in development mode so the developer can manually test the flow.
    const isDevelopment = process.env.NODE_ENV !== "production";

    const responseData = {
      message: isDevelopment
        ? "Patient portal account provisioned. Use the activation token to complete setup (development only)."
        : "Patient portal account provisioned. Activation instructions will be delivered when a notification provider is configured.",
      patientId: patient._id,
      userId: user._id,
      email: normalizedEmail,
      expiresAt: new Date(Date.now() + ACTIVATION_TTL_MS).toISOString(),
    };

    if (isDevelopment) {
      // Safe to surface the raw token in development only.
      responseData.activationToken = rawToken;
    }

    res.status(201).json({ success: true, data: responseData });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/v1/patients/activate
 *
 * Public (unauthenticated) endpoint: the patient submits the activation token
 * and sets their own password.
 *
 * Security properties:
 *   - Verifies token hash against stored hash — raw token is never stored.
 *   - Enforces token expiry.
 *   - Enforces attempt limit to prevent brute force.
 *   - Single-use: the token is deleted after a successful activation.
 *   - The patient cannot activate a different user's account.
 *   - Cross-hospital activation is blocked (hospitalId is verified).
 */
export const activatePatientAccount = async (req, res, next) => {
  try {
    const { token, password } = req.body;

    if (typeof token !== "string" || !token.trim()) {
      throw httpError(400, "Activation token is required");
    }

    if (
      typeof password !== "string" ||
      password.length < 8 ||
      Buffer.byteLength(password, "utf8") > 72
    ) {
      throw httpError(400, "Password must be 8–72 UTF-8 bytes");
    }

    if (!password.trim()) {
      throw httpError(400, "Password cannot contain only whitespace");
    }

    const tokenHash = hashToken(token.trim());

    // Find the token record. Expired documents may still exist briefly before TTL cleanup.
    const tokenRecord = await ActivationToken.findOne({ tokenHash });

    if (!tokenRecord) {
      throw httpError(400, "Invalid or expired activation token");
    }

    // Enforce expiry (belt-and-suspenders in addition to TTL index).
    if (tokenRecord.expiresAt < new Date()) {
      await ActivationToken.deleteOne({ _id: tokenRecord._id });
      throw httpError(400, "Activation token has expired");
    }

    // Enforce attempt limit.
    if (tokenRecord.attempts >= MAX_ACTIVATION_ATTEMPTS) {
      await ActivationToken.deleteOne({ _id: tokenRecord._id });
      throw httpError(429, "Too many failed activation attempts. Request a new activation link.");
    }

    // Increment attempt counter before continuing (counts this try).
    tokenRecord.attempts += 1;
    await tokenRecord.save();

    // Load the User account bound to this token.
    const user = await User.findOne({
      _id: tokenRecord.userId,
      hospitalId: tokenRecord.hospitalId,
      role: "PATIENT",
      isActive: false,
    });

    if (!user) {
      // Account may have been activated already or deleted.
      await ActivationToken.deleteOne({ _id: tokenRecord._id });
      throw httpError(400, "Account is not available for activation");
    }

    // Hash the patient-chosen password.
    const hashedPassword = await bcrypt.hash(password, 12);

    // Activate the account.
    user.password = hashedPassword;
    user.isActive = true;
    user.isEmailVerified = true;
    await user.save();

    // Single-use: delete the token record now.
    await ActivationToken.deleteOne({ _id: tokenRecord._id });

    await writeAuditLog(
      { user: { _id: user._id }, ip: null },
      {
        hospitalId: user.hospitalId,
        action: "PATIENT_ACCOUNT_ACTIVATED",
        resource: "User",
        resourceId: user._id,
        description: "Patient activated portal account",
      }
    );

    res.json({
      success: true,
      message: "Account activated successfully. You can now sign in.",
    });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/v1/patients/:id/resend-activation
 *
 * Hospital Admin or Receptionist cancels the existing token and issues a fresh one.
 */
export const resendActivation = async (req, res, next) => {
  try {
    const patient = await Patient.findOne(
      buildTenantFilter(req.user, { _id: req.params.id, isActive: true })
    );
    if (!patient || !patient.userId) {
      throw httpError(404, "Patient with a provisioned account not found");
    }

    const user = await User.findOne({
      _id: patient.userId,
      hospitalId: patient.hospitalId,
      role: "PATIENT",
      isActive: false,
    });
    if (!user) {
      throw httpError(409, "Account is already active or not in a provisionable state");
    }

    // Remove old tokens for this user.
    await ActivationToken.deleteMany({ userId: user._id });

    const rawToken = crypto.randomBytes(32).toString("hex");
    const tokenHash = hashToken(rawToken);

    await ActivationToken.create({
      userId: user._id,
      hospitalId: patient.hospitalId,
      tokenHash,
      expiresAt: new Date(Date.now() + ACTIVATION_TTL_MS),
    });

    const isDevelopment = process.env.NODE_ENV !== "production";

    const responseData = {
      message: isDevelopment
        ? "New activation token issued (development only)."
        : "New activation instructions will be delivered when a notification provider is configured.",
      expiresAt: new Date(Date.now() + ACTIVATION_TTL_MS).toISOString(),
    };

    if (isDevelopment) {
      responseData.activationToken = rawToken;
    }

    res.json({ success: true, data: responseData });
  } catch (error) {
    next(error);
  }
};
