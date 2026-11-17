import express from "express";
import authenticate from "../../middleware/authenticate.js";
import authorize from "../../middleware/authorize.js";
import {
  createSchedule,
  listSchedules,
  updateSchedule,
  deleteSchedule,
  availability,
} from "./scheduleController.js";
import { validateObjectId } from "../hospitals/hospitalValidation.js";
const router = express.Router();
router.use(authenticate);
router.get(
  "/:doctorId/availability",
  authorize("HOSPITAL_ADMIN", "DOCTOR", "RECEPTIONIST", "PATIENT"),
  validateObjectId,
  availability
);
router.get(
  "/:doctorId/schedules",
  authorize("HOSPITAL_ADMIN", "DOCTOR"),
  validateObjectId,
  listSchedules
);
router.post("/:doctorId/schedules", authorize("HOSPITAL_ADMIN"), validateObjectId, createSchedule);
router.patch("/:doctorId/schedules/:scheduleId", authorize("HOSPITAL_ADMIN"), updateSchedule);
router.delete("/:doctorId/schedules/:scheduleId", authorize("HOSPITAL_ADMIN"), deleteSchedule);
export default router;
