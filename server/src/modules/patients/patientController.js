import Patient from "./patientModel.js";
import PatientCounter from "./patientCounterModel.js";
import User from "../users/userModel.js";
import { buildTenantFilter } from "../../middleware/tenantScope.js";
import { httpError } from "../../utils/httpError.js";
import { writeAuditLog } from "../../utils/audit.js";

const nextMrn = async (hospitalId) => {
  const counter = await PatientCounter.findOneAndUpdate(
    { hospitalId },
    { $inc: { sequence: 1 } },
    { new: true, upsert: true, setDefaultsOnInsert: true }
  );
  return `MRN-${String(counter.sequence).padStart(7, "0")}`;
};

const patientFilter = (req, additional = {}) => {
  if (req.user.role === "PATIENT") {
    return { ...additional, userId: req.user._id, hospitalId: req.user.hospitalId };
  }
  return buildTenantFilter(req.user, additional);
};

export const createPatient = async (req, res, next) => {
  try {
    const hospitalId = req.user.hospitalId;
    if (!hospitalId) {
      throw httpError(400, "Hospital assignment is required");
    }
    // Portal linking is an explicit Hospital Admin operation, never a side effect
    // of registration payload supplied by reception staff.
    const { userId: _userId, hospitalId: _hospitalId, mrn: _mrn, ...patientDetails } = req.body;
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
    res.status(201).json({ success: true, message: "Patient registered", data: { patient } });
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
      { new: true, runValidators: true }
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
    const user = await User.findOne({
      _id: req.body.userId,
      hospitalId: patient.hospitalId,
      role: "PATIENT",
      isActive: true,
    });
    if (!user) {
      throw httpError(400, "Active Patient account for this hospital is required");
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
