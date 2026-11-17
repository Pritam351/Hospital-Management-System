import express from "express";
import authenticate from "../../middleware/authenticate.js";
import authorize from "../../middleware/authorize.js";
import {
  createDoctor,
  listDoctors,
  getDoctor,
  updateDoctor,
  setDoctorStatus,
} from "./doctorController.js";
import { validateObjectId } from "../hospitals/hospitalValidation.js";
const router = express.Router();
router.use(authenticate);
router.get("/", authorize("HOSPITAL_ADMIN", "DOCTOR", "RECEPTIONIST", "NURSE"), listDoctors);
router.get(
  "/:id",
  authorize("HOSPITAL_ADMIN", "DOCTOR", "RECEPTIONIST", "NURSE"),
  validateObjectId,
  getDoctor
);
router.post("/", authorize("HOSPITAL_ADMIN"), createDoctor);
router.patch("/:id", authorize("HOSPITAL_ADMIN"), validateObjectId, updateDoctor);
router.patch("/:id/status", authorize("HOSPITAL_ADMIN"), validateObjectId, setDoctorStatus);
export default router;
