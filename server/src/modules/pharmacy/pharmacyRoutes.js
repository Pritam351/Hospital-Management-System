import express from "express";
import authenticate from "../../middleware/authenticate.js";
import authorize from "../../middleware/authorize.js";
import {
  createMedicine,
  listMedicines,
  getMedicine,
  updateMedicine,
  createBatch,
  listBatches,
  adjustStock,
  movements,
  lowStock,
  expiring,
  pharmacyPrescriptions,
  dispense,
  listDispensations,
} from "./pharmacyController.js";
import { validateObjectId } from "../hospitals/hospitalValidation.js";
const router = express.Router();
router.use(authenticate);
router
  .route("/medicines")
  .post(authorize("HOSPITAL_ADMIN", "PHARMACIST"), createMedicine)
  .get(authorize("HOSPITAL_ADMIN", "PHARMACIST", "DOCTOR", "NURSE"), listMedicines);
router.get(
  "/medicines/:id",
  authorize("HOSPITAL_ADMIN", "PHARMACIST", "DOCTOR", "NURSE"),
  validateObjectId,
  getMedicine
);
router.patch(
  "/medicines/:id",
  authorize("HOSPITAL_ADMIN", "PHARMACIST"),
  validateObjectId,
  updateMedicine
);
router
  .route("/batches")
  .post(authorize("HOSPITAL_ADMIN", "PHARMACIST"), createBatch)
  .get(authorize("HOSPITAL_ADMIN", "PHARMACIST"), listBatches);
router.post("/stock/adjustments", authorize("HOSPITAL_ADMIN", "PHARMACIST"), adjustStock);
router.get("/stock/movements", authorize("HOSPITAL_ADMIN", "PHARMACIST", "ACCOUNTANT"), movements);
router.get("/stock/low-stock", authorize("HOSPITAL_ADMIN", "PHARMACIST"), lowStock);
router.get("/stock/expiring", authorize("HOSPITAL_ADMIN", "PHARMACIST"), expiring);
router.get("/prescriptions", authorize("PHARMACIST"), pharmacyPrescriptions);
router.post("/dispensations", authorize("PHARMACIST"), dispense);
router.get(
  "/dispensations",
  authorize("HOSPITAL_ADMIN", "PHARMACIST", "ACCOUNTANT"),
  listDispensations
);
export default router;
