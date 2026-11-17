import express from "express";
import authenticate from "../../middleware/authenticate.js";
import authorize from "../../middleware/authorize.js";
import {
  createAppointment,
  listAppointments,
  getAppointment,
  reschedule,
  changeStatus,
} from "./appointmentController.js";
import { validateObjectId } from "../hospitals/hospitalValidation.js";
const router = express.Router();
router.use(authenticate);
router
  .route("/")
  .post(authorize("HOSPITAL_ADMIN", "RECEPTIONIST", "PATIENT"), createAppointment)
  .get(authorize("HOSPITAL_ADMIN", "RECEPTIONIST", "DOCTOR", "NURSE", "PATIENT"), listAppointments);
router.get(
  "/:id",
  authorize("HOSPITAL_ADMIN", "RECEPTIONIST", "DOCTOR", "NURSE", "PATIENT"),
  validateObjectId,
  getAppointment
);
router.patch(
  "/:id",
  authorize("HOSPITAL_ADMIN", "RECEPTIONIST", "PATIENT"),
  validateObjectId,
  reschedule
);
router.patch(
  "/:id/status",
  authorize("HOSPITAL_ADMIN", "RECEPTIONIST", "DOCTOR", "PATIENT"),
  validateObjectId,
  changeStatus
);
export default router;
