import express from "express";
import authenticate from "../../middleware/authenticate.js";
import authorize from "../../middleware/authorize.js";
import {
  createDepartment,
  listDepartments,
  getDepartment,
  updateDepartment,
  setDepartmentActive,
} from "./departmentController.js";
import { validateObjectId } from "../hospitals/hospitalValidation.js";
const router = express.Router();
router.use(authenticate, authorize("HOSPITAL_ADMIN"));
router.route("/").post(createDepartment).get(listDepartments);
router.route("/:id").get(validateObjectId, getDepartment).patch(validateObjectId, updateDepartment);
router.patch("/:id/status", validateObjectId, setDepartmentActive);
export default router;
