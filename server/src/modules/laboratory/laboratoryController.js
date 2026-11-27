import mongoose from "mongoose";
import Test from "./laboratoryTestModel.js";
import Order from "./laboratoryOrderModel.js";
import Sample from "./laboratorySampleModel.js";
import Result from "./laboratoryResultModel.js";
import Encounter from "../encounters/encounterModel.js";
import DoctorProfile from "../doctors/doctorProfileModel.js";
import Patient from "../patients/patientModel.js";
import Invoice from "../billing/invoiceModel.js";
import BillingService from "../billing/serviceModel.js";
import { buildTenantFilter } from "../../middleware/tenantScope.js";
import { httpError } from "../../utils/httpError.js";
import { writeAuditLog } from "../../utils/audit.js";
import { generateBusinessId } from "../../utils/idGenerator.js";

const scope = (req, f = {}) => {
  return buildTenantFilter(req.user, f);
};

const audit = (req, action, resource, item) => {
  return writeAuditLog(req, {
    hospitalId: item.hospitalId,
    action,
    resource,
    resourceId: item._id,
  });
};

// ─── Test Catalogue ────────────────────────────────────────────────────────────

export const createTest = async (req, res, next) => {
  try {
    const test = await Test.create({
      ...req.body,
      hospitalId: req.user.hospitalId,
      code: req.body.code?.toUpperCase(),
    });
    await audit(req, "LAB_TEST_CREATED", "LaboratoryTest", test);
    res.status(201).json({ success: true, data: { test } });
  } catch (e) {
    next(e);
  }
};

export const listTests = async (req, res, next) => {
  try {
    const tests = await Test.find(
      scope(
        req,
        req.query.isActive === undefined ? {} : { isActive: req.query.isActive === "true" }
      )
    );
    res.json({ success: true, data: { tests } });
  } catch (e) {
    next(e);
  }
};

export const updateTest = async (req, res, next) => {
  try {
    const test = await Test.findOneAndUpdate(scope(req, { _id: req.params.id }), req.body, {
      returnDocument: "after",
      runValidators: true,
    });
    if (!test) {
      throw httpError(404, "Laboratory test not found");
    }
    await audit(req, "LAB_TEST_UPDATED", "LaboratoryTest", test);
    res.json({ success: true, data: { test } });
  } catch (e) {
    next(e);
  }
};

// ─── Orders ────────────────────────────────────────────────────────────────────

/**
 * Create a lab order with automatic billing invoice generation, idempotency
 * protection against rapid duplicate submissions, and database transaction safety.
 */
export const createOrder = async (req, res, next) => {
  try {
    const doctor = await DoctorProfile.findOne({
      userId: req.user._id,
      hospitalId: req.user.hospitalId,
    });
    const encounter = await Encounter.findOne(scope(req, { _id: req.body.encounterId }));
    if (!doctor || !encounter || String(encounter.doctorId) !== String(doctor._id)) {
      throw httpError(403, "Authorised encounter is required");
    }

    const testIds = req.body.testIds || [];
    if (!Array.isArray(testIds) || testIds.length === 0) {
      throw httpError(400, "At least one test is required");
    }

    const tests = await Test.find(scope(req, { _id: { $in: testIds }, isActive: true }));
    if (!tests.length || tests.length !== testIds.length) {
      throw httpError(400, "Active hospital tests are required");
    }

    // ── Idempotency / Duplicate-order check ──────────────────────────────────
    // Prevent accidental rapid duplicate submissions (e.g. double-click)
    // for the same encounter and identical test set within 30 seconds.
    const incomingTestIds = testIds
      .map((id) => {
        return String(id);
      })
      .sort();

    const recentDuplicate = await Order.findOne(
      scope(req, {
        encounterId: encounter._id,
        status: { $in: ["ORDERED", "SAMPLE_COLLECTED", "PROCESSING"] },
        createdAt: { $gte: new Date(Date.now() - 30 * 1000) },
      })
    );

    if (recentDuplicate) {
      const existingTestIds = recentDuplicate.tests
        .map((t) => {
          return String(t.testId);
        })
        .sort();

      if (
        incomingTestIds.length === existingTestIds.length &&
        incomingTestIds.every((id, idx) => {
          return id === existingTestIds[idx];
        })
      ) {
        throw httpError(
          409,
          "Duplicate laboratory order detected. An order with identical tests was recently placed for this encounter."
        );
      }
    }

    const orderPayload = {
      hospitalId: encounter.hospitalId,
      patientId: encounter.patientId,
      encounterId: encounter._id,
      doctorId: doctor._id,
      priority: req.body.priority || "ROUTINE",
      clinicalNotes: req.body.clinicalNotes || "",
      tests: tests.map((t) => {
        return {
          testId: t._id,
          name: t.name,
          code: t.code,
          sampleType: t.sampleType,
          price: t.price,
        };
      }),
      orderNumber: generateBusinessId("LAB", encounter._id),
    };

    // ── Transaction safety ───────────────────────────────────────────────────
    let session = null;
    let useTransaction = false;

    try {
      session = await mongoose.startSession();
      session.startTransaction();
      useTransaction = true;
    } catch {
      if (session) {
        await session.endSession();
        session = null;
      }
      useTransaction = false;
    }

    if (useTransaction) {
      try {
        const createdOrders = await Order.create([orderPayload], { session });
        const order = createdOrders[0];

        const invoice = await _createLabBillingInvoice(req, order, tests, encounter, session);
        if (invoice) {
          order.billingInvoiceId = invoice._id;
          await order.save({ session });
        }

        await session.commitTransaction();
        await session.endSession();

        await audit(req, "LAB_ORDER_CREATED", "LaboratoryOrder", order);
        return res.status(201).json({ success: true, data: { order } });
      } catch (err) {
        if (session) {
          await session.abortTransaction();
          await session.endSession();
        }
        throw err;
      }
    } else {
      // Standalone MongoDB fallback with explicit compensation / rollback
      let createdOrder = null;
      try {
        createdOrder = await Order.create(orderPayload);
        const invoice = await _createLabBillingInvoice(req, createdOrder, tests, encounter, null);
        if (invoice) {
          createdOrder.billingInvoiceId = invoice._id;
          await createdOrder.save();
        }

        await audit(req, "LAB_ORDER_CREATED", "LaboratoryOrder", createdOrder);
        return res.status(201).json({ success: true, data: { order: createdOrder } });
      } catch (err) {
        if (createdOrder?._id) {
          await Order.deleteOne({ _id: createdOrder._id });
        }
        throw err;
      }
    }
  } catch (e) {
    next(e);
  }
};

/**
 * Create a billing invoice for a lab order using BillingService and Invoice models.
 * Throws on failure to ensure parent transaction or compensation rollback occurs.
 */
const _createLabBillingInvoice = async (req, order, tests, encounter, session = null) => {
  const opts = session ? { session } : {};
  const patient = await Patient.findById(order.patientId).session(session || null);
  if (!patient) {
    throw httpError(404, "Patient not found for billing invoice generation");
  }

  // Build / upsert billing services for each test
  const serviceMap = new Map();
  for (const t of tests) {
    const service = await BillingService.findOneAndUpdate(
      { hospitalId: order.hospitalId, code: `LAB-${t.code}` },
      {
        $setOnInsert: {
          hospitalId: order.hospitalId,
          code: `LAB-${t.code}`,
          name: t.name,
          category: "LABORATORY",
          description: t.description || t.name,
          price: t.price,
          isActive: true,
        },
      },
      { upsert: true, returnDocument: "after", ...opts }
    );
    serviceMap.set(String(t._id), service);
  }

  const items = tests.map((t) => {
    const service = serviceMap.get(String(t._id));
    return {
      description: t.name,
      serviceId: service._id,
      sourceType: "LAB_ORDER",
      sourceId: order._id,
      quantity: 1,
      unitPrice: t.price,
      discount: 0,
      taxRate: 0,
      lineTotal: t.price,
    };
  });

  const existing = await Invoice.exists({
    hospitalId: order.hospitalId,
    "items.sourceType": "LAB_ORDER",
    "items.sourceId": order._id,
    status: { $ne: "CANCELLED" },
  }).session(session || null);

  if (existing) {
    return null;
  }

  const total = items.reduce((s, i) => {
    return s + i.lineTotal;
  }, 0);

  const invoiceData = {
    hospitalId: order.hospitalId,
    patientId: patient._id,
    encounterId: encounter._id,
    items,
    subtotal: total,
    discountTotal: 0,
    taxTotal: 0,
    total,
    outstandingBalance: total,
    status: "ISSUED",
    invoiceNumber: generateBusinessId("INV-LAB", order._id),
  };

  let invoice;
  if (session) {
    const createdInvoices = await Invoice.create([invoiceData], { session });
    invoice = createdInvoices[0];
  } else {
    invoice = await Invoice.create(invoiceData);
  }

  return invoice;
};

export const listOrders = async (req, res, next) => {
  try {
    const f = scope(req, {});
    if (req.user.role === "PATIENT") {
      const p = await Patient.findOne({ userId: req.user._id, hospitalId: req.user.hospitalId });
      f.patientId = p?._id || null;
      f.status = "RELEASED";
    }
    if (req.query.encounterId) {
      f.encounterId = req.query.encounterId;
    }
    if (req.query.status) {
      f.status = req.query.status;
    }
    const orders = await Order.find(f)
      .populate("patientId", "firstName lastName mrn phone")
      .populate({
        path: "doctorId",
        select: "specialisation",
        populate: { path: "userId", select: "name" },
      })
      .sort({ createdAt: -1 });
    res.json({ success: true, data: { orders } });
  } catch (e) {
    next(e);
  }
};

export const getOrder = async (req, res, next) => {
  try {
    const order = await Order.findOne(scope(req, { _id: req.params.id }))
      .populate("patientId", "firstName lastName mrn phone dateOfBirth gender bloodGroup")
      .populate({ path: "doctorId", populate: { path: "userId", select: "name" } });
    if (!order) {
      throw httpError(404, "Laboratory order not found");
    }
    if (req.user.role === "PATIENT") {
      const patient = await Patient.findOne({
        userId: req.user._id,
        hospitalId: req.user.hospitalId,
      });
      if (
        order.status !== "RELEASED" ||
        String(order.patientId._id || order.patientId) !== String(patient?._id)
      ) {
        throw httpError(403, "Laboratory order access denied");
      }
    }
    res.json({ success: true, data: { order } });
  } catch (e) {
    next(e);
  }
};

/**
 * Handle order status transitions and linked billing invoice cancellation.
 * Prevents duplicate cancellation and ensures paid/partially-paid invoices
 * are not silently cancelled.
 */
export const changeOrderStatus = async (req, res, next) => {
  try {
    const order = await Order.findOne(scope(req, { _id: req.params.id }));
    const allowed = {
      ORDERED: ["CANCELLED", "SAMPLE_COLLECTED"],
      SAMPLE_COLLECTED: ["PROCESSING", "REJECTED"],
      PROCESSING: ["RESULT_ENTERED"],
      RESULT_ENTERED: ["VERIFIED"],
      VERIFIED: ["RELEASED"],
    };

    if (!order || !allowed[order.status]?.includes(req.body.status)) {
      throw httpError(409, "Invalid order status transition");
    }

    if (order.status === "CANCELLED") {
      throw httpError(409, "Order is already cancelled");
    }

    order.status = req.body.status;
    if (req.body.status === "CANCELLED") {
      order.cancellationReason = req.body.reason || "";

      // Inspect linked invoice
      const invoice = await Invoice.findOne(
        scope(req, {
          $or: [
            { _id: order.billingInvoiceId },
            { "items.sourceType": "LAB_ORDER", "items.sourceId": order._id },
          ],
        })
      );

      if (invoice && invoice.status !== "CANCELLED" && invoice.status !== "REFUNDED") {
        if (invoice.paidAmount === 0) {
          // Controlled void/cancellation workflow for unpaid invoice
          invoice.status = "CANCELLED";
          invoice.outstandingBalance = 0;
          await invoice.save();
          await audit(req, "INVOICE_CANCELLED_FOR_LAB_ORDER", "Invoice", invoice);
        } else {
          // Paid or partially paid: do not silently cancel!
          if (req.body.processRefund) {
            invoice.status = "REFUNDED";
            invoice.outstandingBalance = 0;
            await invoice.save();
            await audit(req, "INVOICE_REFUNDED_FOR_LAB_ORDER", "Invoice", invoice);
          } else {
            // Keep payment and invoice consistent, record audit log
            await audit(req, "LAB_ORDER_CANCELLED_REFUND_PENDING", "Invoice", invoice);
          }
        }
      }
    }

    await order.save();
    await audit(req, `LAB_ORDER_${order.status}`, "LaboratoryOrder", order);
    res.json({ success: true, data: { order } });
  } catch (e) {
    next(e);
  }
};

// ─── Samples ───────────────────────────────────────────────────────────────────

export const collectSample = async (req, res, next) => {
  try {
    const order = await Order.findOne(scope(req, { _id: req.params.id, status: "ORDERED" }));
    if (!order) {
      throw httpError(409, "Order is not available for sample collection");
    }
    const sample = await Sample.create({
      ...req.body,
      hospitalId: order.hospitalId,
      orderId: order._id,
      collectedBy: req.user._id,
      sampleIdentifier: req.body.sampleIdentifier?.toUpperCase(),
    });
    order.status = "SAMPLE_COLLECTED";
    await order.save();
    await audit(req, "LAB_SAMPLE_COLLECTED", "LaboratorySample", sample);
    res.status(201).json({ success: true, data: { sample } });
  } catch (e) {
    next(e);
  }
};

export const updateSample = async (req, res, next) => {
  try {
    const sample = await Sample.findOneAndUpdate(scope(req, { _id: req.params.id }), req.body, {
      returnDocument: "after",
      runValidators: true,
    });
    if (!sample) {
      throw httpError(404, "Sample not found");
    }
    await audit(req, "LAB_SAMPLE_UPDATED", "LaboratorySample", sample);
    res.json({ success: true, data: { sample } });
  } catch (e) {
    next(e);
  }
};

export const listSamples = async (req, res, next) => {
  try {
    const order = await Order.findOne(scope(req, { _id: req.params.id }));
    if (!order) {
      throw httpError(404, "Laboratory order not found");
    }
    const samples = await Sample.find({ orderId: order._id });
    res.json({ success: true, data: { samples } });
  } catch (e) {
    next(e);
  }
};

// ─── Results ───────────────────────────────────────────────────────────────────

/**
 * Enter a result for a specific test within an order.
 * Supports saving draft results (status ENTERED) and updating existing drafts.
 * Verified results cannot be modified — corrections require the amendment workflow.
 */
export const enterResult = async (req, res, next) => {
  try {
    const order = await Order.findOne(
      scope(req, {
        _id: req.params.id,
        status: { $in: ["SAMPLE_COLLECTED", "PROCESSING", "RESULT_ENTERED"] },
      })
    );
    if (
      !order ||
      !order.tests.some((t) => {
        return String(t.testId) === String(req.body.testId);
      })
    ) {
      throw httpError(400, "Valid processing order test is required");
    }

    // Check for existing result — if already VERIFIED or RELEASED, block modification.
    const existingResult = await Result.findOne({ orderId: order._id, testId: req.body.testId });
    if (existingResult?.status === "VERIFIED" || existingResult?.status === "RELEASED") {
      throw httpError(
        409,
        "Verified results cannot be modified. Use the amendment workflow to correct a released result."
      );
    }

    let result;
    if (existingResult) {
      // Update draft result
      existingResult.value = req.body.value;
      existingResult.units = req.body.units || "";
      existingResult.referenceRange = req.body.referenceRange || "";
      existingResult.abnormalFlag = req.body.abnormalFlag || "";
      existingResult.technicianNotes = req.body.technicianNotes || "";
      existingResult.enteredBy = req.user._id;
      existingResult.history.push({ action: "UPDATED", by: req.user._id });
      result = await existingResult.save();
      await audit(req, "LAB_RESULT_UPDATED", "LaboratoryResult", result);
      return res.json({ success: true, data: { result } });
    }

    result = await Result.create({
      ...req.body,
      hospitalId: order.hospitalId,
      orderId: order._id,
      enteredBy: req.user._id,
      history: [{ action: "ENTERED", by: req.user._id }],
    });

    // Advance order status to RESULT_ENTERED if not already past it
    if (order.status === "SAMPLE_COLLECTED" || order.status === "PROCESSING") {
      order.status = "RESULT_ENTERED";
      await order.save();
    }

    await audit(req, "LAB_RESULT_ENTERED", "LaboratoryResult", result);
    res.status(201).json({ success: true, data: { result } });
  } catch (e) {
    next(e);
  }
};

export const listResults = async (req, res, next) => {
  try {
    const order = await Order.findOne(scope(req, { _id: req.params.id }));
    if (!order) {
      throw httpError(404, "Laboratory order not found");
    }
    const f = { orderId: order._id };
    if (req.user.role === "PATIENT") {
      const patient = await Patient.findOne({
        userId: req.user._id,
        hospitalId: req.user.hospitalId,
      });
      if (String(order.patientId) !== String(patient?._id)) {
        throw httpError(403, "Laboratory results access denied");
      }
      f.status = "RELEASED";
    }
    const results = await Result.find(f)
      .populate("enteredBy", "name")
      .populate("verifiedBy", "name")
      .populate("releasedBy", "name");
    res.json({ success: true, data: { results } });
  } catch (e) {
    next(e);
  }
};

/**
 * resultAction — verify or release a result.
 */
export const resultAction = (action) => {
  return async (req, res, next) => {
    try {
      const result = await Result.findOne(
        scope(req, {
          _id: req.params.id,
          status: action === "VERIFIED" ? "ENTERED" : "VERIFIED",
        })
      );
      if (!result) {
        throw httpError(409, "Result is not ready for this action");
      }
      result.status = action;
      result.history.push({ action, by: req.user._id });
      if (action === "VERIFIED") {
        result.verifiedBy = req.user._id;
      } else {
        result.releasedBy = req.user._id;
      }
      await result.save();

      // ── Advance the parent order's status to match the result action ──────
      // After verifying: check if ALL results for the order are VERIFIED or beyond,
      // then promote the order from RESULT_ENTERED → VERIFIED.
      // After releasing: promote the order from VERIFIED → RELEASED once all results
      // for the order are RELEASED.
      if (action === "VERIFIED") {
        const allResults = await Result.find({ orderId: result.orderId });
        const allVerifiedOrReleased = allResults.every((r) =>
          ["VERIFIED", "RELEASED"].includes(r.status)
        );
        if (allVerifiedOrReleased) {
          await Order.updateOne(
            { _id: result.orderId, status: "RESULT_ENTERED" },
            { $set: { status: "VERIFIED" } }
          );
        }
      } else if (action === "RELEASED") {
        const allResults = await Result.find({ orderId: result.orderId });
        const allReleased = allResults.every((r) => r.status === "RELEASED");
        if (allReleased) {
          await Order.updateOne(
            { _id: result.orderId, status: { $in: ["VERIFIED", "RESULT_ENTERED"] } },
            { $set: { status: "RELEASED" } }
          );
        }
      }

      await audit(req, `LAB_RESULT_${action}`, "LaboratoryResult", result);
      res.json({ success: true, data: { result } });
    } catch (e) {
      next(e);
    }
  };
};

/**
 * Amendment workflow — allows a LAB_TECHNICIAN or HOSPITAL_ADMIN to correct
 * a RELEASED result by creating an amendment history entry.
 */
export const amendResult = async (req, res, next) => {
  try {
    if (!req.body.reason?.trim()) {
      throw httpError(400, "Amendment reason is required");
    }
    const result = await Result.findOne(scope(req, { _id: req.params.id, status: "RELEASED" }));
    if (!result) {
      throw httpError(404, "Released result not found");
    }

    result.history.push({
      action: "AMENDED",
      by: req.user._id,
      reason: req.body.reason,
      priorValue: result.value,
      priorAbnormalFlag: result.abnormalFlag,
    });
    result.value = req.body.value ?? result.value;
    result.units = req.body.units ?? result.units;
    result.abnormalFlag = req.body.abnormalFlag ?? result.abnormalFlag;
    result.technicianNotes = req.body.technicianNotes ?? result.technicianNotes;

    await result.save();
    await audit(req, "LAB_RESULT_AMENDED", "LaboratoryResult", result);
    res.json({ success: true, data: { result } });
  } catch (e) {
    next(e);
  }
};
