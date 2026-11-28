import Service from "./serviceModel.js";
import Invoice from "./invoiceModel.js";
import Payment from "./paymentModel.js";
import Receipt from "./receiptModel.js";
import Patient from "../patients/patientModel.js";
import { buildTenantFilter } from "../../middleware/tenantScope.js";
import { httpError } from "../../utils/httpError.js";
import { writeAuditLog } from "../../utils/audit.js";
import { generateBusinessId } from "../../utils/idGenerator.js";
const scope = (req, f = {}) => buildTenantFilter(req.user, f);
const audit = (req, action, resource, item) =>
  writeAuditLog(req, { hospitalId: item.hospitalId, action, resource, resourceId: item._id });
export const createService = async (req, res, next) => {
  try {
    const service = await Service.create({
      ...req.body,
      hospitalId: req.user.hospitalId,
      code: req.body.code?.toUpperCase(),
    });
    await audit(req, "BILLING_SERVICE_CREATED", "BillingService", service);
    res.status(201).json({ success: true, data: { service } });
  } catch (e) {
    next(e);
  }
};
export const listServices = async (req, res, next) => {
  try {
    res.json({
      success: true,
      data: { services: await Service.find(scope(req, {})).sort({ name: 1 }) },
    });
  } catch (e) {
    next(e);
  }
};
export const updateService = async (req, res, next) => {
  try {
    const service = await Service.findOneAndUpdate(scope(req, { _id: req.params.id }), req.body, {
      returnDocument: "after",
      runValidators: true,
    });
    if (!service) {
      throw httpError(404, "Service not found");
    }
    await audit(req, "BILLING_SERVICE_UPDATED", "BillingService", service);
    res.json({ success: true, data: { service } });
  } catch (e) {
    next(e);
  }
};
export const createInvoice = async (req, res, next) => {
  try {
    const patient = await Patient.findOne(scope(req, { _id: req.body.patientId }));
    if (!patient || !Array.isArray(req.body.items) || !req.body.items.length) {
      throw httpError(400, "Hospital patient and invoice items are required");
    }
    const ids = req.body.items.map((i) => i.serviceId).filter(Boolean);
    const services = await Service.find(scope(req, { _id: { $in: ids }, isActive: true }));
    const map = new Map(services.map((s) => [String(s._id), s]));
    const items = req.body.items.map((input) => {
      const service = map.get(String(input.serviceId));
      if (!service || !Number.isInteger(input.quantity) || input.quantity < 1) {
        throw httpError(400, "Valid active service and quantity are required");
      }
      const discount = Math.min(
        Math.max(Number(input.discount) || 0, 0),
        service.price * input.quantity
      );
      const taxRate = Math.min(Math.max(Number(input.taxRate) || 0, 0), 100);
      const base = service.price * input.quantity - discount;
      return {
        description: service.name,
        serviceId: service._id,
        sourceType: input.sourceType || "",
        sourceId: input.sourceId || null,
        quantity: input.quantity,
        unitPrice: service.price,
        discount,
        taxRate,
        lineTotal: base + (base * taxRate) / 100,
      };
    });
    for (const item of items) {
      if (
        item.sourceId &&
        (await Invoice.exists(
          scope(req, {
            "items.sourceType": item.sourceType,
            "items.sourceId": item.sourceId,
            status: { $ne: "CANCELLED" },
          })
        ))
      ) {
        throw httpError(409, "A source transaction is already charged");
      }
    }
    const subtotal = items.reduce((s, i) => s + i.unitPrice * i.quantity, 0),
      discountTotal = items.reduce((s, i) => s + i.discount, 0),
      taxTotal = items.reduce(
        (s, i) => s + (i.lineTotal - (i.unitPrice * i.quantity - i.discount)),
        0
      ),
      total = items.reduce((s, i) => s + i.lineTotal, 0);
    const invoice = await Invoice.create({
      hospitalId: patient.hospitalId,
      patientId: patient._id,
      encounterId: req.body.encounterId || null,
      items,
      subtotal,
      discountTotal,
      taxTotal,
      total,
      outstandingBalance: total,
      dueDate: req.body.dueDate || null,
      invoiceNumber: generateBusinessId("INV", patient._id),
    });
    await audit(req, "INVOICE_CREATED", "Invoice", invoice);
    res.status(201).json({ success: true, data: { invoice } });
  } catch (e) {
    next(e);
  }
};
export const listInvoices = async (req, res, next) => {
  try {
    const f = scope(req, {});
    if (req.user.role === "PATIENT") {
      const p = await Patient.findOne({ userId: req.user._id, hospitalId: req.user.hospitalId });
      f.patientId = p?._id || null;
    }
    res.json({ success: true, data: { invoices: await Invoice.find(f).sort({ createdAt: -1 }) } });
  } catch (e) {
    next(e);
  }
};
export const getInvoice = async (req, res, next) => {
  try {
    const invoice = await Invoice.findOne(scope(req, { _id: req.params.id }));
    if (!invoice) {
      throw httpError(404, "Invoice not found");
    }
    if (req.user.role === "PATIENT") {
      const patient = await Patient.findOne({
        userId: req.user._id,
        hospitalId: req.user.hospitalId,
      });
      if (String(invoice.patientId) !== String(patient?._id)) {
        throw httpError(403, "Invoice access denied");
      }
    }
    res.json({ success: true, data: { invoice } });
  } catch (e) {
    next(e);
  }
};
export const invoiceStatus = async (req, res, next) => {
  try {
    const invoice = await Invoice.findOne(scope(req, { _id: req.params.id }));
    if (!invoice) {
      throw httpError(404, "Invoice not found");
    }

    const targetStatus = req.body.status;
    if (!["ISSUED", "CANCELLED", "REFUNDED"].includes(targetStatus)) {
      throw httpError(409, "Invalid invoice status transition");
    }

    if (invoice.status === targetStatus) {
      throw httpError(409, `Invoice is already in status ${targetStatus}`);
    }

    if (targetStatus === "CANCELLED") {
      if (invoice.paidAmount > 0) {
        throw httpError(
          409,
          "Paid or partially paid invoices cannot be cancelled without refund processing"
        );
      }
      if (!["DRAFT", "ISSUED"].includes(invoice.status)) {
        throw httpError(409, "Only DRAFT or unpaid ISSUED invoices can be cancelled");
      }
      invoice.status = "CANCELLED";
      invoice.outstandingBalance = 0;
    } else if (targetStatus === "REFUNDED") {
      if (invoice.paidAmount <= 0) {
        throw httpError(409, "Unpaid invoices cannot be refunded. Use cancellation instead.");
      }
      invoice.status = "REFUNDED";
      invoice.outstandingBalance = 0;
    } else if (targetStatus === "ISSUED") {
      if (invoice.status !== "DRAFT") {
        throw httpError(409, "Only DRAFT invoices can be transitioned to ISSUED");
      }
      invoice.status = "ISSUED";
    }

    await invoice.save();
    await audit(req, "INVOICE_STATUS_CHANGED", "Invoice", invoice);
    res.json({ success: true, data: { invoice } });
  } catch (e) {
    next(e);
  }
};
export const pay = async (req, res, next) => {
  try {
    if (!Number.isFinite(req.body.amount) || req.body.amount <= 0) {
      throw httpError(400, "Positive payment amount is required");
    }
    const invoice = await Invoice.findOneAndUpdate(
      scope(req, {
        _id: req.params.id,
        status: { $in: ["ISSUED", "PARTIALLY_PAID"] },
        outstandingBalance: { $gte: req.body.amount },
      }),
      { $inc: { paidAmount: req.body.amount, outstandingBalance: -req.body.amount } },
      { returnDocument: "after" }
    );
    if (!invoice) {
      throw httpError(409, "Invoice is unavailable or payment exceeds outstanding balance");
    }
    invoice.status = invoice.outstandingBalance === 0 ? "PAID" : "PARTIALLY_PAID";
    await invoice.save();
    const payment = await Payment.create({
      hospitalId: invoice.hospitalId,
      paymentNumber: generateBusinessId("PAY", invoice._id),
      invoiceId: invoice._id,
      patientId: invoice.patientId,
      amount: req.body.amount,
      method: req.body.method,
      referenceNumber: req.body.referenceNumber || "",
      receivedBy: req.user._id,
    });
    const receipt = await Receipt.create({
      hospitalId: invoice.hospitalId,
      receiptNumber: generateBusinessId("RCT", payment._id),
      paymentId: payment._id,
      invoiceId: invoice._id,
      patientId: invoice.patientId,
      amount: payment.amount,
      method: payment.method,
      receivedBy: req.user._id,
    });
    await audit(req, "PAYMENT_RECORDED", "Payment", payment);
    res.status(201).json({ success: true, data: { payment, receipt, invoice } });
  } catch (e) {
    next(e);
  }
};
export const payments = async (req, res, next) => {
  try {
    const invoice = await Invoice.findOne(scope(req, { _id: req.params.id }));
    if (!invoice) {
      throw httpError(404, "Invoice not found");
    }
    if (req.user.role === "PATIENT") {
      const patient = await Patient.findOne({
        userId: req.user._id,
        hospitalId: req.user.hospitalId,
      });
      if (String(invoice.patientId) !== String(patient?._id)) {
        throw httpError(403, "Invoice access denied");
      }
    }
    res.json({ success: true, data: { payments: await Payment.find({ invoiceId: invoice._id }) } });
  } catch (e) {
    next(e);
  }
};
export const getPayment = async (req, res, next) => {
  try {
    const payment = await Payment.findOne(scope(req, { _id: req.params.id }));
    if (!payment) {
      throw httpError(404, "Payment not found");
    }
    if (req.user.role === "PATIENT") {
      const patient = await Patient.findOne({
        userId: req.user._id,
        hospitalId: req.user.hospitalId,
      });
      if (String(payment.patientId) !== String(patient?._id)) {
        throw httpError(403, "Payment access denied");
      }
    }
    res.json({ success: true, data: { payment } });
  } catch (e) {
    next(e);
  }
};
export const listReceipts = async (req, res, next) => {
  try {
    const f = scope(req, {});
    if (req.user.role === "PATIENT") {
      const patient = await Patient.findOne({
        userId: req.user._id,
        hospitalId: req.user.hospitalId,
      });
      f.patientId = patient?._id || null;
    } else if (req.query.patientId) {
      f.patientId = req.query.patientId;
    }
    if (req.query.invoiceId) {
      f.invoiceId = req.query.invoiceId;
    }
    const receipts = await Receipt.find(f)
      .populate("invoiceId", "invoiceNumber total status")
      .populate("paymentId", "paymentNumber method referenceNumber createdAt")
      .sort({ createdAt: -1 });
    res.json({ success: true, data: { receipts } });
  } catch (e) {
    next(e);
  }
};
export const getReceipt = async (req, res, next) => {
  try {
    const receipt = await Receipt.findOne(scope(req, { _id: req.params.id }))
      .populate("invoiceId", "invoiceNumber total status")
      .populate("paymentId", "paymentNumber method referenceNumber createdAt");
    if (!receipt) {
      throw httpError(404, "Receipt not found");
    }
    if (req.user.role === "PATIENT") {
      const patient = await Patient.findOne({
        userId: req.user._id,
        hospitalId: req.user.hospitalId,
      });
      if (String(receipt.patientId) !== String(patient?._id)) {
        throw httpError(403, "Receipt access denied");
      }
    }
    res.json({ success: true, data: { receipt } });
  } catch (e) {
    next(e);
  }
};
