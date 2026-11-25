import express from "express";
import authenticate from "../../middleware/authenticate.js";
import authorize from "../../middleware/authorize.js";
import {
  createService,
  listServices,
  updateService,
  createInvoice,
  listInvoices,
  getInvoice,
  invoiceStatus,
  pay,
  payments,
  getPayment,
  listReceipts,
  getReceipt,
} from "./billingController.js";
import { validateObjectId } from "../hospitals/hospitalValidation.js";
const router = express.Router();
router.use(authenticate);
router
  .route("/services")
  .post(authorize("HOSPITAL_ADMIN", "ACCOUNTANT"), createService)
  .get(authorize("HOSPITAL_ADMIN", "ACCOUNTANT", "RECEPTIONIST"), listServices);
router.patch(
  "/services/:id",
  authorize("HOSPITAL_ADMIN", "ACCOUNTANT"),
  validateObjectId,
  updateService
);
router
  .route("/invoices")
  .post(authorize("ACCOUNTANT", "RECEPTIONIST"), createInvoice)
  .get(authorize("HOSPITAL_ADMIN", "ACCOUNTANT", "RECEPTIONIST", "PATIENT"), listInvoices);
router.get(
  "/invoices/:id",
  authorize("HOSPITAL_ADMIN", "ACCOUNTANT", "RECEPTIONIST", "PATIENT"),
  validateObjectId,
  getInvoice
);
router.patch("/invoices/:id/status", authorize("ACCOUNTANT"), validateObjectId, invoiceStatus);
router.post(
  "/invoices/:id/payments",
  authorize("ACCOUNTANT", "RECEPTIONIST"),
  validateObjectId,
  pay
);
router.get(
  "/invoices/:id/payments",
  authorize("HOSPITAL_ADMIN", "ACCOUNTANT", "RECEPTIONIST", "PATIENT"),
  validateObjectId,
  payments
);
router.get(
  "/payments/:id",
  authorize("HOSPITAL_ADMIN", "ACCOUNTANT", "RECEPTIONIST", "PATIENT"),
  validateObjectId,
  getPayment
);
router.get(
  "/receipts",
  authorize("HOSPITAL_ADMIN", "ACCOUNTANT", "RECEPTIONIST", "PATIENT"),
  listReceipts
);
router.get(
  "/receipts/:id",
  authorize("HOSPITAL_ADMIN", "ACCOUNTANT", "RECEPTIONIST", "PATIENT"),
  validateObjectId,
  getReceipt
);
export default router;
