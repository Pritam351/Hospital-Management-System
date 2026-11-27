import express from "express";
import publicRateLimit from "../../middleware/publicRateLimit.js";
import {
  listHospitals,
  getHospital,
  listDepartments,
  listDoctors,
  getDoctor,
  availability,
  bookAppointment,
  contact,
} from "./publicController.js";

const router = express.Router();
const directoryLimit = 120;
const windowMs = 15 * 60 * 1000;

router.get("/hospitals", publicRateLimit(directoryLimit, windowMs), listHospitals);
router.get("/hospitals/:id", publicRateLimit(directoryLimit, windowMs), getHospital);
router.get("/departments", publicRateLimit(directoryLimit, windowMs), listDepartments);
router.get("/doctors", publicRateLimit(directoryLimit, windowMs), listDoctors);
router.get("/doctors/:id", publicRateLimit(directoryLimit, windowMs), getDoctor);
router.get("/doctors/:id/availability", publicRateLimit(30, windowMs), availability);
router.post("/appointments", publicRateLimit(10, windowMs), bookAppointment);
router.post("/contact", publicRateLimit(5, windowMs), contact);

export default router;
