import User from "./userModel.js";
import Patient from "../patients/patientModel.js";
import { createUserAccount } from "../auth/authService.js";
import { buildTenantFilter } from "../../middleware/tenantScope.js";
import { httpError } from "../../utils/httpError.js";
import { writeAuditLog } from "../../utils/audit.js";

const visible = "name email phone role hospitalId isActive isEmailVerified createdAt updatedAt";
const scoped = (req, filter = {}) => buildTenantFilter(req.user, filter);
const ensureManageable = async (req, id) => {
  const user = await User.findOne(scoped(req, { _id: id }));
  if (!user) {
    throw httpError(404, "User not found");
  }
  if (
    user.role === "SUPER_ADMIN" ||
    (req.user.role === "HOSPITAL_ADMIN" && user.role === "HOSPITAL_ADMIN")
  ) {
    throw httpError(403, "This account cannot be managed by your role");
  }
  return user;
};

export const listUsers = async (req, res, next) => {
  try {
    const page = Math.max(Number(req.query.page) || 1, 1);
    const limit = Math.min(Math.max(Number(req.query.limit) || 20, 1), 100);
    const filter = scoped(req, {});
    if (req.query.role) {
      filter.role = req.query.role;
    }
    if (req.query.isActive !== undefined) {
      filter.isActive = req.query.isActive === "true";
    }
    const [users, total] = await Promise.all([
      User.find(filter)
        .select(visible)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit),
      User.countDocuments(filter),
    ]);
    res.json({
      success: true,
      data: { users, pagination: { page, limit, total, pages: Math.ceil(total / limit) } },
    });
  } catch (error) {
    next(error);
  }
};
export const getUser = async (req, res, next) => {
  try {
    const user = await User.findOne(scoped(req, { _id: req.params.id })).select(visible);
    if (!user) {
      throw httpError(404, "User not found");
    }
    res.json({ success: true, data: { user } });
  } catch (error) {
    next(error);
  }
};
export const updateUser = async (req, res, next) => {
  try {
    const user = await ensureManageable(req, req.params.id);
    const allowed = ["name", "phone", "email"];
    if (Object.keys(req.body).some((key) => !allowed.includes(key))) {
      throw httpError(400, "Only name, phone and email may be updated");
    }
    Object.assign(user, req.body);
    await user.save();
    await writeAuditLog(req, {
      hospitalId: user.hospitalId,
      action: "USER_UPDATED",
      resource: "User",
      resourceId: user._id,
      description: "Updated user profile",
    });
    res.json({
      success: true,
      data: {
        user: user.toObject({
          transform: (_doc, ret) => {
            delete ret.password;
            return ret;
          },
        }),
      },
    });
  } catch (error) {
    next(error);
  }
};
export const setUserActive = async (req, res, next) => {
  try {
    if (typeof req.body.isActive !== "boolean") {
      throw httpError(400, "isActive must be a boolean");
    }
    const user = await ensureManageable(req, req.params.id);
    if (String(user._id) === req.user.id) {
      throw httpError(409, "You cannot deactivate your own account");
    }
    user.isActive = req.body.isActive;
    await user.save();
    await writeAuditLog(req, {
      hospitalId: user.hospitalId,
      action: user.isActive ? "USER_ACTIVATED" : "USER_DEACTIVATED",
      resource: "User",
      resourceId: user._id,
      description: "Changed user account status",
    });
    res.json({ success: true, data: { user } });
  } catch (error) {
    next(error);
  }
};
export const provisionPatientAccount = async (req, res, next) => {
  try {
    const patient = await Patient.findOne(scoped(req, { _id: req.body.patientId }));
    if (!patient) {
      throw httpError(404, "Patient not found");
    }
    if (patient.userId) {
      throw httpError(409, "Patient already has a portal account");
    }
    const user = await createUserAccount({
      ...req.body,
      role: "PATIENT",
      hospitalId: patient.hospitalId,
    });
    patient.userId = user.id;
    await patient.save();
    await writeAuditLog(req, {
      hospitalId: patient.hospitalId,
      action: "PATIENT_PORTAL_ACCOUNT_CREATED",
      resource: "User",
      resourceId: user.id,
      description: "Provisioned patient portal account",
    });
    res.status(201).json({ success: true, data: { user, patient } });
  } catch (error) {
    next(error);
  }
};
