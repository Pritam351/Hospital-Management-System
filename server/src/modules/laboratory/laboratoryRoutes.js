import express from "express";
import authenticate from "../../middleware/authenticate.js";
import authorize from "../../middleware/authorize.js";
import {
  createTest,
  listTests,
  updateTest,
  createOrder,
  listOrders,
  getOrder,
  changeOrderStatus,
  collectSample,
  updateSample,
  enterResult,
  listResults,
  resultAction,
} from "./laboratoryController.js";
import { validateObjectId } from "../hospitals/hospitalValidation.js";
const router = express.Router();
router.use(authenticate);
router
  .route("/tests")
  .post(authorize("HOSPITAL_ADMIN"), createTest)
  .get(authorize("HOSPITAL_ADMIN", "DOCTOR", "NURSE", "LAB_TECHNICIAN"), listTests);
router.patch("/tests/:id", authorize("HOSPITAL_ADMIN"), validateObjectId, updateTest);
router
  .route("/orders")
  .post(authorize("DOCTOR"), createOrder)
  .get(
    authorize("HOSPITAL_ADMIN", "DOCTOR", "NURSE", "RECEPTIONIST", "LAB_TECHNICIAN", "PATIENT"),
    listOrders
  );
router.get(
  "/orders/:id",
  authorize("HOSPITAL_ADMIN", "DOCTOR", "NURSE", "RECEPTIONIST", "LAB_TECHNICIAN", "PATIENT"),
  validateObjectId,
  getOrder
);
router.patch(
  "/orders/:id/status",
  authorize("HOSPITAL_ADMIN", "DOCTOR", "LAB_TECHNICIAN", "RECEPTIONIST"),
  validateObjectId,
  changeOrderStatus
);
router.post(
  "/orders/:id/samples",
  authorize("NURSE", "LAB_TECHNICIAN"),
  validateObjectId,
  collectSample
);
router.post("/orders/:id/results", authorize("LAB_TECHNICIAN"), validateObjectId, enterResult);
router.get(
  "/orders/:id/results",
  authorize("HOSPITAL_ADMIN", "DOCTOR", "LAB_TECHNICIAN", "PATIENT"),
  validateObjectId,
  listResults
);
router.patch("/samples/:id", authorize("LAB_TECHNICIAN"), validateObjectId, updateSample);
router.patch(
  "/results/:id/verify",
  authorize("HOSPITAL_ADMIN"),
  validateObjectId,
  resultAction("VERIFIED")
);
router.patch(
  "/results/:id/release",
  authorize("HOSPITAL_ADMIN"),
  validateObjectId,
  resultAction("RELEASED")
);
export default router;
