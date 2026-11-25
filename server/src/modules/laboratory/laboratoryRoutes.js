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
  listSamples,
  enterResult,
  listResults,
  resultAction,
  amendResult,
} from "./laboratoryController.js";
import { validateObjectId } from "../hospitals/hospitalValidation.js";

const router = express.Router();
router.use(authenticate);

// ─── Test Catalogue ────────────────────────────────────────────────────────────
router
  .route("/tests")
  .post(authorize("HOSPITAL_ADMIN"), createTest)
  .get(authorize("HOSPITAL_ADMIN", "DOCTOR", "NURSE", "LAB_TECHNICIAN"), listTests);

router.patch("/tests/:id", authorize("HOSPITAL_ADMIN"), validateObjectId, updateTest);

// ─── Orders ────────────────────────────────────────────────────────────────────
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

// Status transitions (LAB_TECHNICIAN drives most of the workflow)
router.patch(
  "/orders/:id/status",
  authorize("HOSPITAL_ADMIN", "DOCTOR", "LAB_TECHNICIAN", "RECEPTIONIST"),
  validateObjectId,
  changeOrderStatus
);

// ─── Samples ───────────────────────────────────────────────────────────────────
router.post(
  "/orders/:id/samples",
  authorize("NURSE", "LAB_TECHNICIAN"),
  validateObjectId,
  collectSample
);

router.get(
  "/orders/:id/samples",
  authorize("HOSPITAL_ADMIN", "DOCTOR", "NURSE", "LAB_TECHNICIAN"),
  validateObjectId,
  listSamples
);

router.patch("/samples/:id", authorize("LAB_TECHNICIAN"), validateObjectId, updateSample);

// ─── Results ───────────────────────────────────────────────────────────────────
// Enter / update a draft result (supports saving draft results)
router.post("/orders/:id/results", authorize("LAB_TECHNICIAN"), validateObjectId, enterResult);

// List results for an order
router.get(
  "/orders/:id/results",
  authorize("HOSPITAL_ADMIN", "DOCTOR", "LAB_TECHNICIAN", "PATIENT"),
  validateObjectId,
  listResults
);

// Verify a result — LAB_TECHNICIAN or HOSPITAL_ADMIN
router.patch(
  "/results/:id/verify",
  authorize("LAB_TECHNICIAN", "HOSPITAL_ADMIN"),
  validateObjectId,
  resultAction("VERIFIED")
);

// Release a result — HOSPITAL_ADMIN only (makes result visible to patient)
router.patch(
  "/results/:id/release",
  authorize("HOSPITAL_ADMIN", "LAB_TECHNICIAN"),
  validateObjectId,
  resultAction("RELEASED")
);

// Amendment of released results — requires explicit reason
router.patch(
  "/results/:id/amend",
  authorize("LAB_TECHNICIAN", "HOSPITAL_ADMIN"),
  validateObjectId,
  amendResult
);

export default router;
