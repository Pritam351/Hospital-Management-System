import mongoose from "mongoose";
import Medicine from "./medicineModel.js";
import Batch from "./medicineBatchModel.js";
import Movement from "./stockMovementModel.js";
import Dispensation from "./dispensationModel.js";
import Prescription from "../prescriptions/prescriptionModel.js";
import Invoice from "../billing/invoiceModel.js";
import BillingService from "../billing/serviceModel.js";
import { buildTenantFilter } from "../../middleware/tenantScope.js";
import { httpError } from "../../utils/httpError.js";
import { writeAuditLog } from "../../utils/audit.js";
import { generateBusinessId } from "../../utils/idGenerator.js";
const scope = (req, f = {}) => buildTenantFilter(req.user, f);
const audit = (req, action, resource, item) =>
  writeAuditLog(req, { hospitalId: item.hospitalId, action, resource, resourceId: item._id });
export const createMedicine = async (req, res, next) => {
  try {
    const medicine = await Medicine.create({ ...req.body, hospitalId: req.user.hospitalId });
    await audit(req, "MEDICINE_CREATED", "Medicine", medicine);
    res.status(201).json({ success: true, data: { medicine } });
  } catch (e) {
    next(e);
  }
};
export const listMedicines = async (req, res, next) => {
  try {
    const f = scope(req, {});
    if (req.query.search) {
      f.name = new RegExp(req.query.search, "i");
    }
    const medicines = await Medicine.find(f).sort({ name: 1 });
    res.json({ success: true, data: { medicines } });
  } catch (e) {
    next(e);
  }
};
export const getMedicine = async (req, res, next) => {
  try {
    const medicine = await Medicine.findOne(scope(req, { _id: req.params.id }));
    if (!medicine) {
      throw httpError(404, "Medicine not found");
    }
    res.json({ success: true, data: { medicine } });
  } catch (e) {
    next(e);
  }
};
export const updateMedicine = async (req, res, next) => {
  try {
    const medicine = await Medicine.findOneAndUpdate(scope(req, { _id: req.params.id }), req.body, {
      returnDocument: "after",
      runValidators: true,
    });
    if (!medicine) {
      throw httpError(404, "Medicine not found");
    }
    await audit(req, "MEDICINE_UPDATED", "Medicine", medicine);
    res.json({ success: true, data: { medicine } });
  } catch (e) {
    next(e);
  }
};
export const createBatch = async (req, res, next) => {
  try {
    const qty = Number(req.body.initialQuantity);
    const purchasePrice = Number(req.body.purchasePrice);
    const sellingPrice = Number(req.body.sellingPrice);
    const batchNumber = req.body.batchNumber?.trim().toUpperCase();

    if (!batchNumber) {
      throw httpError(400, "Batch number is required");
    }
    if (!Number.isInteger(qty) || qty <= 0) {
      throw httpError(400, "Initial quantity must be a positive integer");
    }
    if (
      !Number.isFinite(purchasePrice) ||
      purchasePrice < 0 ||
      !Number.isFinite(sellingPrice) ||
      sellingPrice < 0
    ) {
      throw httpError(400, "Purchase and selling prices must be non-negative numbers");
    }
    if (
      !req.body.expiryDate ||
      Number.isNaN(new Date(req.body.expiryDate).getTime()) ||
      new Date(req.body.expiryDate) <= new Date()
    ) {
      throw httpError(400, "Active medicine and future expiry date are required");
    }

    const medicine = await Medicine.findOne(
      scope(req, { _id: req.body.medicineId, isActive: true })
    );
    if (!medicine) {
      throw httpError(400, "Active medicine and future expiry date are required");
    }
    const batch = await Batch.create({
      ...req.body,
      hospitalId: req.user.hospitalId,
      initialQuantity: qty,
      availableQuantity: qty,
      purchasePrice,
      sellingPrice,
      batchNumber,
    });
    await Movement.create({
      hospitalId: batch.hospitalId,
      batchId: batch._id,
      medicineId: batch.medicineId,
      type: "RECEIPT",
      quantity: batch.initialQuantity,
      reason: "Initial stock receipt",
      performedBy: req.user._id,
    });
    await audit(req, "STOCK_RECEIVED", "MedicineBatch", batch);
    res.status(201).json({ success: true, data: { batch } });
  } catch (e) {
    next(e);
  }
};
export const listBatches = async (req, res, next) => {
  try {
    const f = scope(req, {});
    if (req.query.medicineId) {
      f.medicineId = req.query.medicineId;
    }
    const batches = await Batch.find(f).populate("medicineId", "name strength unit");
    res.json({ success: true, data: { batches } });
  } catch (e) {
    next(e);
  }
};
export const adjustStock = async (req, res, next) => {
  try {
    if (!Number.isInteger(req.body.quantity) || !req.body.reason) {
      throw httpError(400, "Integer quantity and adjustment reason are required");
    }
    const batch = await Batch.findOneAndUpdate(
      scope(req, {
        _id: req.body.batchId,
        availableQuantity: { $gte: Math.max(-req.body.quantity, 0) },
      }),
      { $inc: { availableQuantity: req.body.quantity } },
      { returnDocument: "after" }
    );
    if (!batch) {
      throw httpError(409, "Stock adjustment would make inventory negative");
    }
    const move = await Movement.create({
      hospitalId: batch.hospitalId,
      batchId: batch._id,
      medicineId: batch.medicineId,
      type: "ADJUSTMENT",
      quantity: req.body.quantity,
      reason: req.body.reason,
      performedBy: req.user._id,
    });
    await audit(req, "STOCK_ADJUSTED", "StockMovement", move);
    res.json({ success: true, data: { batch, movement: move } });
  } catch (e) {
    next(e);
  }
};
export const movements = async (req, res, next) => {
  try {
    const items = await Movement.find(
      scope(req, req.query.batchId ? { batchId: req.query.batchId } : {})
    ).sort({ createdAt: -1 });
    res.json({ success: true, data: { movements: items } });
  } catch (e) {
    next(e);
  }
};
export const lowStock = async (req, res, next) => {
  try {
    const threshold = Math.max(Number(req.query.threshold) || 10, 0);
    const batches = await Batch.find(
      scope(req, {
        availableQuantity: { $lte: threshold },
        recalled: false,
        expiryDate: { $gt: new Date() },
      })
    );
    res.json({ success: true, data: { batches, threshold } });
  } catch (e) {
    next(e);
  }
};
export const expiring = async (req, res, next) => {
  try {
    const days = Math.min(Math.max(Number(req.query.days) || 30, 1), 365);
    const until = new Date(Date.now() + days * 86400000);
    const batches = await Batch.find(
      scope(req, { expiryDate: { $lte: until }, availableQuantity: { $gt: 0 } })
    );
    res.json({ success: true, data: { batches } });
  } catch (e) {
    next(e);
  }
};
export const pharmacyPrescriptions = async (req, res, next) => {
  try {
    const prescriptions = await Prescription.find(
      scope(req, { status: { $in: ["SIGNED", "ACTIVE", "PARTIALLY_DISPENSED"] } })
    );
    res.json({ success: true, data: { prescriptions } });
  } catch (e) {
    next(e);
  }
};
/**
 * Dispense medicines for a signed/active/partially-dispensed prescription.
 *
 * Safety guarantees:
 *   - Atomically claims the prescription to prevent concurrent duplicate dispensing.
 *   - Validates remaining quantities against prior non-cancelled dispensations.
 *   - Atomically deducts stock only from non-expired, non-recalled batches with sufficient stock.
 *   - Generates the billing invoice within the same transaction (or rolls back all
 *     writes via compensating actions if standalone MongoDB does not support transactions).
 *   - Never returns success if invoice generation fails.
 */
export const dispense = async (req, res, next) => {
  try {
    if (!req.body?.prescriptionId || !Array.isArray(req.body.items) || !req.body.items.length) {
      throw httpError(400, "Dispensable prescription and items are required");
    }

    // Atomically claim the prescription so two concurrent requests cannot dispense it simultaneously.
    const prescription = await Prescription.findOneAndUpdate(
      scope(req, {
        _id: req.body.prescriptionId,
        status: { $in: ["SIGNED", "ACTIVE", "PARTIALLY_DISPENSED"] },
      }),
      { $set: { status: "DISPENSED" } },
      { returnDocument: "before" }
    );

    if (!prescription) {
      throw httpError(
        409,
        "Prescription is unavailable, already dispensed, or currently being processed"
      );
    }

    const originalStatus = prescription.status;

    const recordRollbackFailure = (failures, step, error, extra = {}) => {
      const entry = {
        step,
        error: error?.message || String(error),
        ...extra,
      };
      failures.push(entry);
      console.error("[MEDCORE] Pharmacy rollback step failed", {
        hospitalId: String(prescription.hospitalId),
        prescriptionId: String(prescription._id),
        requestId: req.id || null,
        ...entry,
      });
    };

    const releaseClaimOnError = async () => {
      try {
        await Prescription.updateOne(
          { _id: prescription._id },
          { $set: { status: originalStatus } }
        );
        return { ok: true };
      } catch (rollbackErr) {
        const failure = {
          step: "prescription_status",
          targetStatus: originalStatus,
          error: rollbackErr?.message || String(rollbackErr),
        };
        console.error("[MEDCORE] Pharmacy prescription claim rollback failed", {
          hospitalId: String(prescription.hospitalId),
          prescriptionId: String(prescription._id),
          requestId: req.id || null,
          ...failure,
        });
        return { ok: false, failure };
      }
    };

    const attachRollbackFailure = (err, failures) => {
      if (failures.length > 0 && err && typeof err === "object") {
        err.rollbackFailed = true;
        err.rollbackFailures = failures;
        console.error("[MEDCORE] Pharmacy rollback incomplete — manual reconciliation required", {
          hospitalId: String(prescription.hospitalId),
          prescriptionId: String(prescription._id),
          requestId: req.id || null,
          failureCount: failures.length,
          failedSteps: failures.map((f) => f.step),
        });
      }
    };

    // Compute already-dispensed quantities per item index to support safe partial dispensing.
    let priorDispensations = [];
    try {
      priorDispensations = await Dispensation.find({
        hospitalId: prescription.hospitalId,
        prescriptionId: prescription._id,
        status: { $ne: "CANCELLED" },
      });
    } catch (err) {
      const claimResult = await releaseClaimOnError();
      if (!claimResult.ok) {
        attachRollbackFailure(err, [claimResult.failure]);
      }
      throw err;
    }

    const dispensedByIndex = new Map();
    for (const prior of priorDispensations) {
      for (const item of prior.items || []) {
        const prev = dispensedByIndex.get(item.prescriptionItemIndex) || 0;
        dispensedByIndex.set(item.prescriptionItemIndex, prev + item.quantity);
      }
    }

    // Validate requested items before mutating batches.
    const seenIndices = new Set();
    for (const input of req.body.items) {
      const idx = input.prescriptionItemIndex;
      if (!Number.isInteger(idx) || seenIndices.has(idx)) {
        const validationErr = httpError(400, "Valid unique prescription item index is required");
        const claimResult = await releaseClaimOnError();
        if (!claimResult.ok) {
          attachRollbackFailure(validationErr, [claimResult.failure]);
        }
        throw validationErr;
      }
      seenIndices.add(idx);

      const prescribed = prescription.items[idx];
      const alreadyDispensed = dispensedByIndex.get(idx) || 0;
      const remaining = prescribed ? prescribed.quantity - alreadyDispensed : 0;

      if (
        !prescribed ||
        !Number.isInteger(input.quantity) ||
        input.quantity < 1 ||
        input.quantity > remaining
      ) {
        const validationErr = httpError(400, "Invalid prescribed quantity");
        const claimResult = await releaseClaimOnError();
        if (!claimResult.ok) {
          attachRollbackFailure(validationErr, [claimResult.failure]);
        }
        throw validationErr;
      }
    }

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

    const executeDispense = async (activeSession) => {
      const opts = activeSession ? { session: activeSession } : {};
      const deductedBatches = [];
      let createdDisp = null;
      const createdMovementIds = [];
      let createdInvoice = null;

      try {
        const items = [];
        for (const input of req.body.items) {
          const batch = await Batch.findOneAndUpdate(
            scope(req, {
              _id: input.batchId,
              medicineId: input.medicineId,
              availableQuantity: { $gte: input.quantity },
              expiryDate: { $gt: new Date() },
              recalled: false,
            }),
            { $inc: { availableQuantity: -input.quantity } },
            { returnDocument: "after", ...opts }
          );
          if (!batch) {
            throw httpError(409, "Batch is expired, recalled, or has insufficient stock");
          }
          deductedBatches.push({ batchId: batch._id, quantity: input.quantity });
          items.push({
            prescriptionItemIndex: input.prescriptionItemIndex,
            medicineId: input.medicineId,
            batchId: batch._id,
            quantity: input.quantity,
            unitPrice: batch.sellingPrice,
          });
        }

        // Determine if prescription is fully or partially dispensed after this dispensation.
        const updatedByIndex = new Map(dispensedByIndex);
        for (const item of items) {
          const prev = updatedByIndex.get(item.prescriptionItemIndex) || 0;
          updatedByIndex.set(item.prescriptionItemIndex, prev + item.quantity);
        }
        const allItemsDispensed = prescription.items.every((prescribedItem, idx) => {
          return (updatedByIndex.get(idx) || 0) >= prescribedItem.quantity;
        });

        const total = items.reduce((sum, item) => sum + item.quantity * item.unitPrice, 0);
        const dispPayload = {
          hospitalId: prescription.hospitalId,
          dispensationNumber: generateBusinessId("DSP", prescription._id),
          prescriptionId: prescription._id,
          patientId: prescription.patientId,
          pharmacistId: req.user._id,
          items,
          total,
          status: allItemsDispensed ? "COMPLETED" : "PARTIAL",
        };

        if (activeSession) {
          const created = await Dispensation.create([dispPayload], { session: activeSession });
          createdDisp = created[0];
        } else {
          createdDisp = await Dispensation.create(dispPayload);
        }

        for (const item of items) {
          const movePayload = {
            hospitalId: createdDisp.hospitalId,
            batchId: item.batchId,
            medicineId: item.medicineId,
            type: "DISPENSE",
            quantity: -item.quantity,
            reason: "Prescription dispensing",
            performedBy: req.user._id,
            referenceId: createdDisp._id,
          };
          const createdMove = activeSession
            ? (await Movement.create([movePayload], { session: activeSession }))[0]
            : await Movement.create(movePayload);
          createdMovementIds.push(createdMove._id);
        }

        const targetRxStatus = allItemsDispensed ? "DISPENSED" : "PARTIALLY_DISPENSED";
        await Prescription.updateOne(
          { _id: prescription._id },
          { $set: { status: targetRxStatus } },
          opts
        );

        createdInvoice = await _createPharmacyBillingInvoice(
          createdDisp,
          items,
          prescription,
          activeSession
        );

        return { disp: createdDisp, invoice: createdInvoice, prescriptionStatus: targetRxStatus };
      } catch (err) {
        if (!activeSession) {
          // Compensating rollback for standalone MongoDB
          const rollbackFailures = [];
          for (const b of deductedBatches) {
            try {
              await Batch.updateOne(
                { _id: b.batchId },
                { $inc: { availableQuantity: b.quantity } }
              );
            } catch (rollbackErr) {
              recordRollbackFailure(rollbackFailures, "batch_restore", rollbackErr, {
                batchId: String(b.batchId),
                quantity: b.quantity,
              });
            }
          }
          if (createdMovementIds.length) {
            try {
              await Movement.deleteMany({ _id: { $in: createdMovementIds } });
            } catch (rollbackErr) {
              recordRollbackFailure(rollbackFailures, "movement_delete", rollbackErr, {
                movementCount: createdMovementIds.length,
              });
            }
          }
          if (createdInvoice?._id) {
            try {
              await Invoice.deleteOne({ _id: createdInvoice._id });
            } catch (rollbackErr) {
              recordRollbackFailure(rollbackFailures, "invoice_delete", rollbackErr, {
                invoiceId: String(createdInvoice._id),
              });
            }
          }
          if (createdDisp?._id) {
            try {
              await Dispensation.deleteOne({ _id: createdDisp._id });
            } catch (rollbackErr) {
              recordRollbackFailure(rollbackFailures, "dispensation_delete", rollbackErr, {
                dispensationId: String(createdDisp._id),
              });
            }
          }
          const claimResult = await releaseClaimOnError();
          if (!claimResult.ok) {
            rollbackFailures.push(claimResult.failure);
          }
          attachRollbackFailure(err, rollbackFailures);
        }
        throw err;
      }
    };

    let result;
    if (useTransaction) {
      try {
        result = await executeDispense(session);
        await session.commitTransaction();
        await session.endSession();
      } catch (err) {
        const rollbackFailures = [];
        if (session) {
          try {
            await session.abortTransaction();
          } catch (abortErr) {
            recordRollbackFailure(rollbackFailures, "transaction_abort", abortErr);
          }
          try {
            await session.endSession();
          } catch (endErr) {
            recordRollbackFailure(rollbackFailures, "session_end", endErr);
          }
        }
        const claimResult = await releaseClaimOnError();
        if (!claimResult.ok) {
          rollbackFailures.push(claimResult.failure);
        }
        attachRollbackFailure(err, rollbackFailures);
        throw err;
      }
    } else {
      result = await executeDispense(null);
    }

    await audit(req, "PRESCRIPTION_DISPENSED", "Dispensation", result.disp);
    res.status(201).json({
      success: true,
      data: {
        dispensation: result.disp,
        invoice: result.invoice,
        prescriptionStatus: result.prescriptionStatus,
      },
    });
  } catch (e) {
    next(e);
  }
};

const _createPharmacyBillingInvoice = async (disp, items, prescription, session = null) => {
  const opts = session ? { session } : {};
  const dispensedItems = await Promise.all(
    items.map(async (item) => {
      const medicine = await Medicine.findById(item.medicineId).session(session || null);
      const medName = medicine?.name || "Medicine";
      const serviceCode = `PHARM-${String(item.medicineId).slice(-6).toUpperCase()}`;
      const service = await BillingService.findOneAndUpdate(
        { hospitalId: prescription.hospitalId, code: serviceCode },
        {
          $setOnInsert: {
            hospitalId: prescription.hospitalId,
            code: serviceCode,
            name: medName,
            category: "PHARMACY",
            description: `${medName} (dispensed)`,
            price: item.unitPrice,
            isActive: true,
          },
        },
        { upsert: true, returnDocument: "after", ...opts }
      );
      return {
        description: medName,
        serviceId: service._id,
        sourceType: "DISPENSATION",
        sourceId: disp._id,
        quantity: item.quantity,
        unitPrice: item.unitPrice,
        discount: 0,
        taxRate: 0,
        lineTotal: item.quantity * item.unitPrice,
      };
    })
  );

  const alreadyBilled = await Invoice.exists({
    hospitalId: prescription.hospitalId,
    "items.sourceType": "DISPENSATION",
    "items.sourceId": disp._id,
    status: { $ne: "CANCELLED" },
  }).session(session || null);

  if (alreadyBilled) {
    throw httpError(409, "Dispensation has already been billed");
  }

  const invTotal = dispensedItems.reduce((s, i) => s + i.lineTotal, 0);
  const invoicePayload = {
    hospitalId: prescription.hospitalId,
    patientId: prescription.patientId,
    encounterId: prescription.encounterId || null,
    items: dispensedItems,
    subtotal: invTotal,
    discountTotal: 0,
    taxTotal: 0,
    total: invTotal,
    outstandingBalance: invTotal,
    status: "ISSUED",
    invoiceNumber: generateBusinessId("INV-PHARM", disp._id),
  };

  if (session) {
    const createdInvoices = await Invoice.create([invoicePayload], { session });
    return createdInvoices[0];
  }
  return Invoice.create(invoicePayload);
};
export const listDispensations = async (req, res, next) => {
  try {
    const dispensations = await Dispensation.find(scope(req, {})).sort({ createdAt: -1 });
    res.json({ success: true, data: { dispensations } });
  } catch (e) {
    next(e);
  }
};
