import Encounter from "./encounterModel.js";
import Appointment from "../appointments/appointmentModel.js";
import DoctorProfile from "../doctors/doctorProfileModel.js";
import Patient from "../patients/patientModel.js";
import Prescription from "../prescriptions/prescriptionModel.js";
import { buildTenantFilter } from "../../middleware/tenantScope.js";
import { httpError } from "../../utils/httpError.js";
import { writeAuditLog } from "../../utils/audit.js";
import { generateBusinessId } from "../../utils/idGenerator.js";
const scope = (req, f = {}) => buildTenantFilter(req.user, f);
const ownDoctor = (req) =>
  DoctorProfile.findOne({ userId: req.user._id, hospitalId: req.user.hospitalId });
export const createEncounter = async (req, res, next) => {
  try {
    const appointment = await Appointment.findOne(
      scope(req, { _id: req.body.appointmentId, status: "CHECKED_IN" })
    );
    if (!appointment) {
      throw httpError(409, "A checked-in appointment is required");
    }
    const doctor = await ownDoctor(req);
    if (!doctor || String(appointment.doctorId) !== String(doctor._id)) {
      throw httpError(403, "Only the assigned doctor can start this encounter");
    }
    const encounter = await Encounter.create({
      ...req.body,
      hospitalId: appointment.hospitalId,
      appointmentId: appointment._id,
      patientId: appointment.patientId,
      doctorId: doctor._id,
      encounterNumber: generateBusinessId("ENC", appointment._id),
      createdBy: req.user._id,
    });
    appointment.status = "IN_PROGRESS";
    await appointment.save();
    await writeAuditLog(req, {
      hospitalId: encounter.hospitalId,
      action: "ENCOUNTER_CREATED",
      resource: "Encounter",
      resourceId: encounter._id,
    });
    res.status(201).json({ success: true, data: { encounter } });
  } catch (error) {
    next(error);
  }
};
export const listEncounters = async (req, res, next) => {
  try {
    const f = scope(req, {});
    if (req.user.role === "DOCTOR") {
      const doctor = await ownDoctor(req);
      f.doctorId = doctor?._id || null;
    }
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
    if (req.query.appointmentId) {
      f.appointmentId = req.query.appointmentId;
    }
    if (req.query.status) {
      f.status = req.query.status;
    }
    const encounters = await Encounter.find(f)
      .populate("patientId", "firstName lastName mrn dateOfBirth gender phone bloodGroup")
      .populate({
        path: "doctorId",
        select: "specialisation registrationNumber userId",
        populate: { path: "userId", select: "name" },
      })
      .populate("appointmentId", "startAt endAt status reason")
      .sort({ occurredAt: -1 });
    res.json({ success: true, data: { encounters } });
  } catch (error) {
    next(error);
  }
};
export const getEncounter = async (req, res, next) => {
  try {
    const encounter = await Encounter.findOne(scope(req, { _id: req.params.id }))
      .populate(
        "patientId",
        "firstName lastName mrn dateOfBirth gender phone bloodGroup address emergencyContact"
      )
      .populate({
        path: "doctorId",
        select: "specialisation registrationNumber userId",
        populate: { path: "userId", select: "name" },
      })
      .populate("appointmentId", "startAt endAt status reason");
    if (!encounter) {
      throw httpError(404, "Encounter not found");
    }
    if (req.user.role === "DOCTOR") {
      const doctor = await ownDoctor(req);
      if (String(encounter.doctorId?._id || encounter.doctorId) !== String(doctor?._id)) {
        throw httpError(403, "Encounter access denied");
      }
    }
    res.json({ success: true, data: { encounter } });
  } catch (error) {
    next(error);
  }
};
export const updateEncounter = async (req, res, next) => {
  try {
    const encounter = await Encounter.findOne(scope(req, { _id: req.params.id }));
    if (!encounter) {
      throw httpError(404, "Encounter not found");
    }
    const doctor = await ownDoctor(req);
    if (
      !doctor ||
      String(encounter.doctorId) !== String(doctor._id) ||
      encounter.status === "SIGNED"
    ) {
      throw httpError(403, "Encounter cannot be updated");
    }
    const allowed = [
      "chiefComplaint",
      "symptoms",
      "medicalHistory",
      "allergies",
      "vitals",
      "examinationNotes",
      "status",
    ];
    if (Object.keys(req.body).some((key) => !allowed.includes(key))) {
      throw httpError(400, "Invalid encounter fields");
    }
    Object.assign(encounter, req.body);
    await encounter.save();
    if (["COMPLETED", "SIGNED"].includes(encounter.status)) {
      const appointment = await Appointment.findOne(scope(req, { _id: encounter.appointmentId }));
      if (appointment && appointment.status === "IN_PROGRESS") {
        appointment.status = "COMPLETED";
        appointment.completedAt = appointment.completedAt || new Date();
        await appointment.save();
      }

      // Automatically sign any DRAFT prescriptions linked to this finalised encounter
      const draftPrescriptions = await Prescription.find({
        encounterId: encounter._id,
        status: "DRAFT",
      });
      for (const rx of draftPrescriptions) {
        rx.status = "SIGNED";
        rx.signedAt = rx.signedAt || new Date();
        await rx.save();
        await writeAuditLog(req, {
          hospitalId: rx.hospitalId,
          action: "PRESCRIPTION_SIGNED",
          resource: "Prescription",
          resourceId: rx._id,
        });
      }
    }
    await writeAuditLog(req, {
      hospitalId: encounter.hospitalId,
      action: "ENCOUNTER_UPDATED",
      resource: "Encounter",
      resourceId: encounter._id,
    });
    res.json({ success: true, data: { encounter } });
  } catch (error) {
    next(error);
  }
};

export const recordVitals = async (req, res, next) => {
  try {
    if (!req.body.vitals || typeof req.body.vitals !== "object") {
      throw httpError(400, "Vitals are required");
    }
    const encounter = await Encounter.findOne(scope(req, { _id: req.params.id }));
    if (!encounter || ["SIGNED", "CANCELLED"].includes(encounter.status)) {
      throw httpError(409, "Vitals cannot be recorded for this encounter");
    }
    encounter.vitals = { ...encounter.vitals?.toObject?.(), ...req.body.vitals };
    await encounter.save();
    await writeAuditLog(req, {
      hospitalId: encounter.hospitalId,
      action: "ENCOUNTER_VITALS_RECORDED",
      resource: "Encounter",
      resourceId: encounter._id,
    });
    res.json({ success: true, data: { encounter } });
  } catch (error) {
    next(error);
  }
};
