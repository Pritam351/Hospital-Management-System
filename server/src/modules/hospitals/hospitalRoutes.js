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
router.use(authenticate, authorize("SUPER_ADMIN"));
router.route("/").post(validateHospital, createHospital).get(listHospitals);
router
  .route("/:id")
  .get(validateObjectId, getHospital)
  .patch(validateObjectId, validateHospitalUpdate, updateHospital);
router.patch("/:id/status", validateObjectId, validateHospitalStatus, changeHospitalStatus);
router.patch("/:id/admin", validateObjectId, assignHospitalAdmin);
export default router;
