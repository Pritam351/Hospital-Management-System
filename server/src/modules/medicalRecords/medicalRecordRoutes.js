import express from "express";
import authenticate from "../../middleware/authenticate.js";
import authorize from "../../middleware/authorize.js";
import {
  createRecord,
  getRecord,
  listRecords,
  updateRecord,
  signRecord,
  amendRecord,
} from "./medicalRecordController.js";
import { validateObjectId } from "../hospitals/hospitalValidation.js";
const router = express.Router();
router.use(authenticate);
router
  .route("/")
  .post(authorize("DOCTOR"), createRecord)
  .get(authorize("HOSPITAL_ADMIN", "DOCTOR", "NURSE", "PATIENT"), listRecords);
router.get(
  "/:id",
  authorize("HOSPITAL_ADMIN", "DOCTOR", "NURSE", "PATIENT"),
  validateObjectId,
  getRecord
);
router.patch("/:id", authorize("DOCTOR"), validateObjectId, updateRecord);
router.patch("/:id/sign", authorize("DOCTOR"), validateObjectId, signRecord);
router.post("/:id/amendments", authorize("DOCTOR"), validateObjectId, amendRecord);
export default router;
