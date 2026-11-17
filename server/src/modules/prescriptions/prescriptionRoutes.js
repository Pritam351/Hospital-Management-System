import express from "express";
import authenticate from "../../middleware/authenticate.js";
import authorize from "../../middleware/authorize.js";
import {
  createPrescription,
  listPrescriptions,
  getPrescription,
  updatePrescription,
  signPrescription,
} from "./prescriptionController.js";
import { validateObjectId } from "../hospitals/hospitalValidation.js";
const router = express.Router();
router.use(authenticate);
router
  .route("/")
  .post(authorize("DOCTOR"), createPrescription)
  .get(authorize("HOSPITAL_ADMIN", "DOCTOR", "PATIENT", "PHARMACIST"), listPrescriptions);
router.get(
  "/:id",
  authorize("HOSPITAL_ADMIN", "DOCTOR", "PATIENT", "PHARMACIST"),
  validateObjectId,
  getPrescription
);
router.patch("/:id", authorize("DOCTOR"), validateObjectId, updatePrescription);
router.patch("/:id/sign", authorize("DOCTOR"), validateObjectId, signPrescription);
export default router;
