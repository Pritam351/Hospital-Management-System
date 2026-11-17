import express from "express";
import authenticate from "../../middleware/authenticate.js";
import authorize from "../../middleware/authorize.js";
import {
  createPatient,
  listPatients,
  getPatient,
  updatePatient,
  linkPatientAccount,
} from "./patientController.js";
import { validatePatient, validatePatientId } from "./patientValidation.js";

const router = express.Router();
router.use(authenticate);
router.get("/", authorize("HOSPITAL_ADMIN", "RECEPTIONIST", "DOCTOR", "NURSE"), listPatients);
router.post("/", authorize("HOSPITAL_ADMIN", "RECEPTIONIST"), validatePatient, createPatient);
router.get(
  "/:id",
  authorize("HOSPITAL_ADMIN", "RECEPTIONIST", "DOCTOR", "NURSE", "PATIENT"),
  validatePatientId,
  getPatient
);
router.patch("/:id", authorize("HOSPITAL_ADMIN", "RECEPTIONIST"), validatePatientId, updatePatient);
router.patch("/:id/account", authorize("HOSPITAL_ADMIN"), validatePatientId, linkPatientAccount);
export default router;
