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
      new: true,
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
    const medicine = await Medicine.findOne(
      scope(req, { _id: req.body.medicineId, isActive: true })
    );
    if (!medicine || new Date(req.body.expiryDate) <= new Date()) {
      throw httpError(400, "Active medicine and future expiry date are required");
    }
    const batch = await Batch.create({
      ...req.body,
      hospitalId: req.user.hospitalId,
      availableQuantity: req.body.initialQuantity,
      batchNumber: req.body.batchNumber?.toUpperCase(),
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
      { new: true }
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
export const dispense = async (req, res, next) => {
  try {
    const prescription = await Prescription.findOne(
      scope(req, {
        _id: req.body.prescriptionId,
        status: { $in: ["SIGNED", "ACTIVE", "PARTIALLY_DISPENSED"] },
      })
    );
    if (!prescription || !Array.isArray(req.body.items) || !req.body.items.length) {
      throw httpError(400, "Dispensable prescription and items are required");
    }
    const items = [];
    for (const input of req.body.items) {
      const prescribed = prescription.items[input.prescriptionItemIndex];
      if (!prescribed || input.quantity > prescribed.quantity || input.quantity < 1) {
        throw httpError(400, "Invalid prescribed quantity");
      }
      const batch = await Batch.findOneAndUpdate(
        scope(req, {
          _id: input.batchId,
          medicineId: input.medicineId,
          availableQuantity: { $gte: input.quantity },
          expiryDate: { $gt: new Date() },
          recalled: false,
        }),
        { $inc: { availableQuantity: -input.quantity } },
        { new: true }
      );
      if (!batch) {
        throw httpError(409, "Batch is expired, recalled, or has insufficient stock");
      }
      items.push({
        prescriptionItemIndex: input.prescriptionItemIndex,
        medicineId: input.medicineId,
        batchId: batch._id,
        quantity: input.quantity,
        unitPrice: batch.sellingPrice,
      });
    }
    const total = items.reduce((sum, item) => sum + item.quantity * item.unitPrice, 0);
    const disp = await Dispensation.create({
      hospitalId: prescription.hospitalId,
      dispensationNumber: `DSP-${Date.now()}-${String(prescription._id).slice(-4)}`,
      prescriptionId: prescription._id,
      patientId: prescription.patientId,
      pharmacistId: req.user._id,
      items,
      total,
      status: "COMPLETED",
    });
    await Promise.all(
      items.map((item) =>
        Movement.create({
          hospitalId: disp.hospitalId,
          batchId: item.batchId,
          medicineId: item.medicineId,
          type: "DISPENSE",
          quantity: -item.quantity,
          reason: "Prescription dispensing",
          performedBy: req.user._id,
          referenceId: disp._id,
        })
      )
    );
    prescription.status = "DISPENSED";
    await prescription.save();
    await audit(req, "PRESCRIPTION_DISPENSED", "Dispensation", disp);

    // ── Generate billing invoice for the dispensation ──────────────────────────
    try {
      const dispensedItems = await Promise.all(
        items.map(async (item) => {
          const medicine = await Medicine.findById(item.medicineId);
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
            { upsert: true, new: true }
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
      });

      if (!alreadyBilled) {
        const invTotal = dispensedItems.reduce((s, i) => s + i.lineTotal, 0);
        await Invoice.create({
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
          invoiceNumber: `INV-PHARM-${Date.now()}-${String(disp._id).slice(-4).toUpperCase()}`,
        });
      }
    } catch (invErr) {
      // Log but do not fail the dispensation if invoice generation fails
      console.error("Pharmacy invoice generation failed:", invErr.message);
    }

    res.status(201).json({ success: true, data: { dispensation: disp } });
  } catch (e) {
    next(e);
  }
};
export const listDispensations = async (req, res, next) => {
  try {
    const dispensations = await Dispensation.find(scope(req, {})).sort({ createdAt: -1 });
    res.json({ success: true, data: { dispensations } });
  } catch (e) {
    next(e);
  }
};
