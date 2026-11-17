import express from "express";
import authenticate from "../../middleware/authenticate.js";
import authorize from "../../middleware/authorize.js";
import {
  createStaff,
  listStaff,
  getStaff,
  updateStaff,
  setStaffActive,
} from "./staffController.js";
import { validateObjectId } from "../hospitals/hospitalValidation.js";
const router = express.Router();
router.use(authenticate, authorize("HOSPITAL_ADMIN"));
router.route("/").post(createStaff).get(listStaff);
router.route("/:id").get(validateObjectId, getStaff).patch(validateObjectId, updateStaff);
router.patch("/:id/status", validateObjectId, setStaffActive);
export default router;
