import express from "express";
import authenticate from "../../middleware/authenticate.js";
import authorize from "../../middleware/authorize.js";
import {
  createHospital,
  listHospitals,
  getHospital,
  updateHospital,
  changeHospitalStatus,
  assignHospitalAdmin,
} from "./hospitalController.js";
import {
  validateHospital,
  validateHospitalUpdate,
  validateHospitalStatus,
  validateObjectId,
} from "./hospitalValidation.js";

const router = express.Router();
router.use(authenticate);
router
  .route("/")
  .post(authorize("SUPER_ADMIN"), validateHospital, createHospital)
  .get(authorize("SUPER_ADMIN"), listHospitals);
router
  .route("/:id")
  .get(authorize("SUPER_ADMIN", "HOSPITAL_ADMIN"), validateObjectId, getHospital)
  .patch(
    authorize("SUPER_ADMIN", "HOSPITAL_ADMIN"),
    validateObjectId,
    validateHospitalUpdate,
    updateHospital
  );
router.patch(
  "/:id/status",
  authorize("SUPER_ADMIN"),
  validateObjectId,
  validateHospitalStatus,
  changeHospitalStatus
);
router.patch("/:id/admin", authorize("SUPER_ADMIN"), validateObjectId, assignHospitalAdmin);
export default router;
