import express from "express";
import authenticate from "../../middleware/authenticate.js";
import authorize from "../../middleware/authorize.js";
import {
  listUsers,
  getUser,
  updateUser,
  setUserActive,
  provisionPatientAccount,
} from "./userController.js";
import { validateObjectId } from "../hospitals/hospitalValidation.js";
const router = express.Router();
router.use(authenticate, authorize("SUPER_ADMIN", "HOSPITAL_ADMIN"));
router.get("/", listUsers);
router.post("/patient-accounts", provisionPatientAccount);
router.get("/:id", validateObjectId, getUser);
router.patch("/:id", validateObjectId, updateUser);
router.patch("/:id/status", validateObjectId, setUserActive);
export default router;
