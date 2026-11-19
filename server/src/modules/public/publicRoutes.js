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
router.get("/hospitals", publicRateLimit(), listHospitals);
router.get("/hospitals/:id", publicRateLimit(), getHospital);
router.get("/departments", publicRateLimit(), listDepartments);
router.get("/doctors", publicRateLimit(), listDoctors);
router.get("/doctors/:id", publicRateLimit(), getDoctor);
router.get("/doctors/:id/availability", publicRateLimit(20), availability);
router.post("/appointments", publicRateLimit(10), bookAppointment);
router.post("/contact", publicRateLimit(5), contact);
export default router;
