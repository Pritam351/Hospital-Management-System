import express from "express";
import authenticate from "../../middleware/authenticate.js";
import authorize from "../../middleware/authorize.js";
import {
  createEncounter,
  listEncounters,
  getEncounter,
  updateEncounter,
  recordVitals,
} from "./encounterController.js";
import { validateObjectId } from "../hospitals/hospitalValidation.js";
const router = express.Router();
router.use(authenticate);
router
  .route("/")
  .post(authorize("DOCTOR"), createEncounter)
  .get(authorize("HOSPITAL_ADMIN", "DOCTOR", "NURSE", "PATIENT"), listEncounters);
router
  .route("/:id")
  .get(authorize("HOSPITAL_ADMIN", "DOCTOR", "NURSE"), validateObjectId, getEncounter)
  .patch(authorize("DOCTOR"), validateObjectId, updateEncounter);
router.patch("/:id/vitals", authorize("DOCTOR", "NURSE"), validateObjectId, recordVitals);
export default router;
