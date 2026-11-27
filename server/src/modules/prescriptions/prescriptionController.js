import Prescription from "./prescriptionModel.js";
import Encounter from "../encounters/encounterModel.js";
import DoctorProfile from "../doctors/doctorProfileModel.js";
import Patient from "../patients/patientModel.js";
import { buildTenantFilter } from "../../middleware/tenantScope.js";
import { httpError } from "../../utils/httpError.js";
import { writeAuditLog } from "../../utils/audit.js";
import { generateBusinessId } from "../../utils/idGenerator.js";
const scope = (req, f = {}) => buildTenantFilter(req.user, f);
const ownDoctor = (req) =>
  DoctorProfile.findOne({ userId: req.user._id, hospitalId: req.user.hospitalId });
export const createPrescription = async (req, res, next) => {
  try {
    const encounter = await Encounter.findOne(scope(req, { _id: req.body.encounterId }));
    const doctor = await ownDoctor(req);
    if (!encounter || !doctor || String(encounter.doctorId) !== String(doctor._id)) {
      throw httpError(403, "Authorised encounter is required");
    }
    const prescription = await Prescription.create({
      ...req.body,
      hospitalId: encounter.hospitalId,
      encounterId: encounter._id,
      patientId: encounter.patientId,
      doctorId: doctor._id,
      prescriptionNumber: generateBusinessId("RX", encounter._id),
    });
    await writeAuditLog(req, {
      hospitalId: prescription.hospitalId,
      action: "PRESCRIPTION_CREATED",
      resource: "Prescription",
      resourceId: prescription._id,
    });
    res.status(201).json({ success: true, data: { prescription } });
  } catch (error) {
    next(error);
  }
};
export const listPrescriptions = async (req, res, next) => {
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

      // Reconcile any existing draft prescriptions whose encounter has been finalised
      if (patient) {
        const draftRxs = await Prescription.find({
          hospitalId: req.user.hospitalId,
          patientId: patient._id,
          status: "DRAFT",
        });
        for (const rx of draftRxs) {
          const enc = await Encounter.findById(rx.encounterId);
          if (enc && ["COMPLETED", "SIGNED"].includes(enc.status)) {
            rx.status = "SIGNED";
            rx.signedAt = rx.signedAt || enc.updatedAt || new Date();
            await rx.save();
          }
        }
      }

      f.status = { $in: ["SIGNED", "ACTIVE", "PARTIALLY_DISPENSED", "DISPENSED"] };
    } else {
      if (req.query.patientId) {
        f.patientId = req.query.patientId;
      }
      if (req.query.status) {
        f.status = req.query.status;
      }
    }
    if (req.user.role === "PHARMACIST") {
      f.status = { $in: ["SIGNED", "ACTIVE", "PARTIALLY_DISPENSED"] };
    }
    if (req.query.encounterId) {
      f.encounterId = req.query.encounterId;
    }
    const prescriptions = await Prescription.find(f)
      .populate("patientId", "firstName lastName mrn dateOfBirth gender")
      .populate({
        path: "doctorId",
        select: "specialisation registrationNumber userId",
        populate: { path: "userId", select: "name" },
      })
      .populate("hospitalId", "name code phone email address")
      .sort({ createdAt: -1 });
    res.json({ success: true, data: { prescriptions } });
  } catch (error) {
    next(error);
  }
};
export const getPrescription = async (req, res, next) => {
  try {
    const prescription = await Prescription.findOne(scope(req, { _id: req.params.id }))
      .populate("patientId", "firstName lastName mrn dateOfBirth gender bloodGroup address")
      .populate({
        path: "doctorId",
        select: "specialisation registrationNumber userId",
        populate: { path: "userId", select: "name" },
      })
      .populate("hospitalId", "name code phone email address");
    if (!prescription) {
      throw httpError(404, "Prescription not found");
    }
    if (req.user.role === "PATIENT") {
      const patient = await Patient.findOne({
        userId: req.user._id,
        hospitalId: req.user.hospitalId,
      });

      // Reconcile if encounter was finalised
      if (prescription.status === "DRAFT") {
        const enc = await Encounter.findById(prescription.encounterId);
        if (enc && ["COMPLETED", "SIGNED"].includes(enc.status)) {
          prescription.status = "SIGNED";
          prescription.signedAt = prescription.signedAt || enc.updatedAt || new Date();
          await prescription.save();
        }
      }

      if (
        !["SIGNED", "ACTIVE", "PARTIALLY_DISPENSED", "DISPENSED"].includes(prescription.status) ||
        String(prescription.patientId?._id || prescription.patientId) !== String(patient?._id)
      ) {
        throw httpError(403, "Prescription access denied");
      }
    }
    res.json({ success: true, data: { prescription } });
  } catch (error) {
    next(error);
  }
};
export const updatePrescription = async (req, res, next) => {
  try {
    const prescription = await Prescription.findOne(
      scope(req, { _id: req.params.id, status: "DRAFT" })
    );
    const doctor = await ownDoctor(req);
    if (!prescription || !doctor || String(prescription.doctorId) !== String(doctor._id)) {
      throw httpError(403, "Only your draft prescription may be updated");
    }
    const allowed = ["items", "notes"];
    if (Object.keys(req.body).some((key) => !allowed.includes(key))) {
      throw httpError(400, "Only prescription items and notes may be updated");
    }
    if (req.body.items) {
      prescription.items = req.body.items;
    }
    if (req.body.notes !== undefined) {
      prescription.notes = req.body.notes;
    }
    await prescription.save();
    await writeAuditLog(req, {
      hospitalId: prescription.hospitalId,
      action: "PRESCRIPTION_UPDATED",
      resource: "Prescription",
      resourceId: prescription._id,
    });
    res.json({ success: true, data: { prescription } });
  } catch (error) {
    next(error);
  }
};
export const signPrescription = async (req, res, next) => {
  try {
    const prescription = await Prescription.findOne(
      scope(req, { _id: req.params.id, status: "DRAFT" })
    );
    const doctor = await ownDoctor(req);
    if (!prescription || !doctor || String(prescription.doctorId) !== String(doctor._id)) {
      throw httpError(403, "Prescription cannot be signed");
    }
    prescription.status = "SIGNED";
    prescription.signedAt = new Date();
    await prescription.save();
    await writeAuditLog(req, {
      hospitalId: prescription.hospitalId,
      action: "PRESCRIPTION_SIGNED",
      resource: "Prescription",
      resourceId: prescription._id,
    });
    res.json({ success: true, data: { prescription } });
  } catch (error) {
    next(error);
  }
};
