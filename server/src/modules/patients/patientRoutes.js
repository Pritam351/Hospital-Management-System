import express from "express";
import authenticate from "../../middleware/authenticate.js";
import authorize from "../../middleware/authorize.js";
import {
  createPatient,
  listPatients,
  getPatient,
  updatePatient,
  linkPatientAccount,
  getPatientMe,
  updatePatientMe,
  provisionPatientAccount,
  activatePatientAccount,
  resendActivation,
} from "./patientController.js";
import { validatePatient, validatePatientId } from "./patientValidation.js";
import authRateLimit from "../../middleware/authRateLimit.js";

const router = express.Router();

// ── Public activation (unauthenticated) ─────────────────────────────────────
// Rate-limited to prevent brute-force on token submission.
router.post("/activate", authRateLimit, activatePatientAccount);

// ── Authenticated routes ────────────────────────────────────────────────────
router.use(authenticate);

// Patient self-service (PATIENT role only).
router.get("/me", authorize("PATIENT"), getPatientMe);
router.patch("/me", authorize("PATIENT"), updatePatientMe);

// Staff patient management.
router.get("/", authorize("HOSPITAL_ADMIN", "RECEPTIONIST", "DOCTOR", "NURSE"), listPatients);
router.post("/", authorize("HOSPITAL_ADMIN", "RECEPTIONIST"), validatePatient, createPatient);

// Patient record endpoints — PATIENT can retrieve only their own (enforced in controller).
router.get(
  "/:id",
  authorize("HOSPITAL_ADMIN", "RECEPTIONIST", "DOCTOR", "NURSE", "PATIENT"),
  validatePatientId,
  getPatient
);
router.patch("/:id", authorize("HOSPITAL_ADMIN", "RECEPTIONIST"), validatePatientId, updatePatient);

// Account management (staff only).
router.patch("/:id/account", authorize("HOSPITAL_ADMIN"), validatePatientId, linkPatientAccount);
router.post(
  "/:id/provision",
  authorize("HOSPITAL_ADMIN", "RECEPTIONIST"),
  validatePatientId,
  provisionPatientAccount
);
router.post(
  "/:id/resend-activation",
  authorize("HOSPITAL_ADMIN", "RECEPTIONIST"),
  validatePatientId,
  resendActivation
);

export default router;
