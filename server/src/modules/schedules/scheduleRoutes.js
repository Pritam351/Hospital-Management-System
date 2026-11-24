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
import { validateDoctorId, validateScheduleParams } from "./scheduleValidation.js";

const router = express.Router();
router.use(authenticate);

router.get(
  "/:doctorId/availability",
  authorize("HOSPITAL_ADMIN", "DOCTOR", "RECEPTIONIST", "PATIENT"),
  validateDoctorId,
  availability
);
router.get(
  "/:doctorId/schedules",
  authorize("HOSPITAL_ADMIN", "DOCTOR"),
  validateDoctorId,
  listSchedules
);
router.post("/:doctorId/schedules", authorize("HOSPITAL_ADMIN"), validateDoctorId, createSchedule);
router.patch(
  "/:doctorId/schedules/:scheduleId",
  authorize("HOSPITAL_ADMIN"),
  validateScheduleParams,
  updateSchedule
);
router.delete(
  "/:doctorId/schedules/:scheduleId",
  authorize("HOSPITAL_ADMIN"),
  validateScheduleParams,
  deleteSchedule
);

export default router;
