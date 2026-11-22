import MedicalRecord from "./medicalRecordModel.js";
import Encounter from "../encounters/encounterModel.js";
import DoctorProfile from "../doctors/doctorProfileModel.js";
import Patient from "../patients/patientModel.js";
import { buildTenantFilter } from "../../middleware/tenantScope.js";
import { httpError } from "../../utils/httpError.js";
import { writeAuditLog } from "../../utils/audit.js";
const scope = (req, f = {}) => buildTenantFilter(req.user, f);
const ownDoctor = (req) =>
  DoctorProfile.findOne({ userId: req.user._id, hospitalId: req.user.hospitalId });
const fields = ["diagnoses", "treatmentPlan", "clinicalNotes", "observations", "followUp"];
export const createRecord = async (req, res, next) => {
  try {
    const encounter = await Encounter.findOne(scope(req, { _id: req.body.encounterId }));
    const doctor = await ownDoctor(req);
    if (!encounter || !doctor || String(encounter.doctorId) !== String(doctor._id)) {
      throw httpError(403, "Authorised encounter is required");
    }
    const record = await MedicalRecord.create({
      ...req.body,
      hospitalId: encounter.hospitalId,
      encounterId: encounter._id,
      patientId: encounter.patientId,
      doctorId: doctor._id,
    });
    await writeAuditLog(req, {
      hospitalId: record.hospitalId,
      action: "MEDICAL_RECORD_CREATED",
      resource: "MedicalRecord",
      resourceId: record._id,
    });
    res.status(201).json({ success: true, data: { record } });
  } catch (error) {
    next(error);
  }
};
export const listRecords = async (req, res, next) => {
  try {
    const f = scope(req, {});
    if (req.user.role === "PATIENT") {
      const patient = await Patient.findOne({
        userId: req.user._id,
        hospitalId: req.user.hospitalId,
      });
      f.patientId = patient?._id || null;
      f.status = "SIGNED";
    }
    if (req.query.patientId) {
      f.patientId = req.query.patientId;
    }
    if (req.query.encounterId) {
      f.encounterId = req.query.encounterId;
    }
    if (req.query.status) {
      f.status = req.query.status;
    }
    const records = await MedicalRecord.find(f)
      .populate("patientId", "firstName lastName mrn dateOfBirth gender bloodGroup")
      .populate({
        path: "doctorId",
        select: "specialisation registrationNumber userId",
        populate: { path: "userId", select: "name" },
      })
      .populate("encounterId", "encounterNumber occurredAt status chiefComplaint vitals")
      .populate("amendments.authorId", "name role")
      .sort({ createdAt: -1 });
    res.json({ success: true, data: { records } });
  } catch (error) {
    next(error);
  }
};

export const getRecord = async (req, res, next) => {
  try {
    const record = await MedicalRecord.findOne(scope(req, { _id: req.params.id }))
      .populate("patientId", "firstName lastName mrn dateOfBirth gender bloodGroup")
      .populate({
        path: "doctorId",
        select: "specialisation registrationNumber userId",
        populate: { path: "userId", select: "name" },
      })
      .populate("encounterId", "encounterNumber occurredAt status chiefComplaint vitals")
      .populate("amendments.authorId", "name role");
    if (!record) {
      throw httpError(404, "Medical record not found");
    }
    if (req.user.role === "PATIENT") {
      const patient = await Patient.findOne({
        userId: req.user._id,
        hospitalId: req.user.hospitalId,
      });
      if (record.status !== "SIGNED" || String(record.patientId) !== String(patient?._id)) {
        throw httpError(403, "Record access denied");
      }
    }
    res.json({ success: true, data: { record } });
  } catch (error) {
    next(error);
  }
};
export const updateRecord = async (req, res, next) => {
  try {
    const record = await MedicalRecord.findOne(scope(req, { _id: req.params.id }));
    const doctor = await ownDoctor(req);
    if (!record || !doctor || String(record.doctorId) !== String(doctor._id)) {
      throw httpError(403, "Record access denied");
    }
    if (record.status === "SIGNED") {
      throw httpError(409, "Signed records must be amended, not overwritten");
    }
    if (Object.keys(req.body).some((key) => !fields.includes(key))) {
      throw httpError(400, "Invalid clinical record fields");
    }
    Object.assign(record, req.body);
    await record.save();
    await writeAuditLog(req, {
      hospitalId: record.hospitalId,
      action: "MEDICAL_RECORD_UPDATED",
      resource: "MedicalRecord",
      resourceId: record._id,
    });
    res.json({ success: true, data: { record } });
  } catch (error) {
    next(error);
  }
};
export const signRecord = async (req, res, next) => {
  try {
    const record = await MedicalRecord.findOne(scope(req, { _id: req.params.id, status: "DRAFT" }));
    const doctor = await ownDoctor(req);
    if (!record || !doctor || String(record.doctorId) !== String(doctor._id)) {
      throw httpError(403, "Record cannot be signed");
    }
    record.status = "SIGNED";
    record.signedAt = new Date();
    await record.save();
    await writeAuditLog(req, {
      hospitalId: record.hospitalId,
      action: "MEDICAL_RECORD_SIGNED",
      resource: "MedicalRecord",
      resourceId: record._id,
    });
    res.json({ success: true, data: { record } });
  } catch (error) {
    next(error);
  }
};
export const amendRecord = async (req, res, next) => {
  try {
    const record = await MedicalRecord.findOne(
      scope(req, { _id: req.params.id, status: "SIGNED" })
    );
    const doctor = await ownDoctor(req);
    if (!record || !doctor || String(record.doctorId) !== String(doctor._id) || !req.body.reason) {
      throw httpError(403, "Signed record amendment is not permitted");
    }
    const updates = Object.fromEntries(
      Object.entries(req.body.updates || {}).filter(([key]) => fields.includes(key))
    );
    if (!Object.keys(updates).length) {
      throw httpError(400, "Clinical amendment content is required");
    }
    const priorContent = Object.fromEntries(fields.map((key) => [key, record[key]]));
    record.amendments.push({
      authorId: req.user._id,
      reason: req.body.reason,
      priorContent,
      updatedContent: updates,
    });
    Object.assign(record, updates);
    await record.save();
    await writeAuditLog(req, {
      hospitalId: record.hospitalId,
      action: "MEDICAL_RECORD_AMENDED",
      resource: "MedicalRecord",
      resourceId: record._id,
    });
    res.json({ success: true, data: { record } });
  } catch (error) {
    next(error);
  }
};
