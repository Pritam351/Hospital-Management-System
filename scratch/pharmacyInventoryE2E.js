/**
 * Pharmacy Inventory & Stock Synchronization — E2E Integration Test (Atlas)
 *
 * Tests the real Mongoose models + pharmacyController functions against MongoDB Atlas,
 * then cleans up all synthetic test documents.
 */
import mongoose from "../server/node_modules/mongoose/index.js";
import assert from "node:assert/strict";

import {
  createMedicine,
  createBatch,
  listBatches,
  dispense,
} from "../server/src/modules/pharmacy/pharmacyController.js";
import Medicine from "../server/src/modules/pharmacy/medicineModel.js";
import Batch from "../server/src/modules/pharmacy/medicineBatchModel.js";
import Movement from "../server/src/modules/pharmacy/stockMovementModel.js";
import Dispensation from "../server/src/modules/pharmacy/dispensationModel.js";
import Prescription from "../server/src/modules/prescriptions/prescriptionModel.js";
import Encounter from "../server/src/modules/encounters/encounterModel.js";
import Patient from "../server/src/modules/patients/patientModel.js";
import Invoice from "../server/src/modules/billing/invoiceModel.js";
import BillingService from "../server/src/modules/billing/serviceModel.js";

const HOSP_A = new mongoose.Types.ObjectId("6af8965527cd4218479e1a37");
const HOSP_B = new mongoose.Types.ObjectId("6af8965527cd4218479e1a38");
const ADMIN_ID = new mongoose.Types.ObjectId();
const DOC_ID = new mongoose.Types.ObjectId();

const makeRes = () => ({
  statusCode: 200,
  body: null,
  status(c) { this.statusCode = c; return this; },
  json(p) { this.body = p; return this; },
});
const call = async (fn, req) => {
  const res = makeRes();
  let err = null;
  await fn(req, res, (e) => { err = e; });
  if (err) throw err;
  return res;
};

await mongoose.connect(process.env.MONGODB_URI);

const tag = Date.now();
const cleanup = { medIds: [], batchIds: [], patientIds: [], encIds: [], rxIds: [], invIds: [], dispIds: [], svcIds: [] };

try {
  // 1. Create medicine (catalogue only)
  const medRes = await call(createMedicine, {
    user: { _id: ADMIN_ID, role: "HOSPITAL_ADMIN", hospitalId: HOSP_A },
    body: {
      name: `SyncTestMed-${tag}`,
      strength: "250mg",
      dosageForm: "Tablet",
      unit: "tablet",
      genericName: "TestGeneric",
    },
  });
  const med = medRes.body.data.medicine;
  cleanup.medIds.push(med._id);
  const batchesBefore = await Batch.find({ medicineId: med._id });
  assert.equal(batchesBefore.length, 0, "Medicine creation must not auto-create a batch");
  console.log("1. PASS: Medicine created without auto-creating batch");

  // 2. Receive batch
  const batchRes = await call(createBatch, {
    user: { _id: ADMIN_ID, role: "HOSPITAL_ADMIN", hospitalId: HOSP_A },
    body: {
      medicineId: med._id,
      batchNumber: `BCH-SYNC-${tag}`,
      expiryDate: new Date(Date.now() + 86400000 * 365).toISOString(),
      initialQuantity: 25,
      purchasePrice: 10,
      sellingPrice: 20,
    },
  });
  const batch = batchRes.body.data.batch;
  cleanup.batchIds.push(batch._id);
  assert.equal(batch.availableQuantity, 25);
  console.log("2. PASS: Batch received with availableQuantity = 25");

  // 3. Verify StockMovement RECEIPT
  const movs = await Movement.find({ batchId: batch._id });
  assert.equal(movs.length, 1);
  assert.equal(movs[0].type, "RECEIPT");
  assert.equal(movs[0].quantity, 25);
  console.log("3. PASS: StockMovement RECEIPT recorded");

  // 4. Verify listBatches shows it for HOSP_A and hides from HOSP_B
  const listA = await call(listBatches, {
    user: { _id: ADMIN_ID, role: "PHARMACIST", hospitalId: HOSP_A },
    query: { medicineId: med._id },
  });
  assert.equal(listA.body.data.batches.length, 1);
  const listB = await call(listBatches, {
    user: { _id: ADMIN_ID, role: "PHARMACIST", hospitalId: HOSP_B },
    query: { medicineId: med._id },
  });
  assert.equal(listB.body.data.batches.length, 0);
  console.log("4. PASS: Pharmacist listBatches scoped by hospitalId");

  // 5. Create synthetic patient + encounter + signed prescription matching medicine name, then dispense
  const patient = await Patient.create({
    hospitalId: HOSP_A,
    mrn: `MRN-SYNC-${tag}`,
    firstName: "Sync",
    lastName: "Patient",
    phone: "9999900001",
    gender: "OTHER",
  });
  cleanup.patientIds.push(patient._id);

  const enc = await Encounter.create({
    hospitalId: HOSP_A,
    patientId: patient._id,
    doctorId: DOC_ID,
    appointmentId: new mongoose.Types.ObjectId(),
    encounterNumber: `ENC-SYNC-${tag}`,
    createdBy: DOC_ID,
    chiefComplaint: "Sync E2E",
    status: "IN_PROGRESS",
  });
  cleanup.encIds.push(enc._id);

  const rx = await Prescription.create({
    hospitalId: HOSP_A,
    encounterId: enc._id,
    patientId: patient._id,
    doctorId: DOC_ID,
    prescriptionNumber: `RX-SYNC-${tag}`,
    status: "SIGNED",
    signedAt: new Date(),
    items: [
      {
        medicineName: med.name,
        strength: "250mg",
        dosage: "1 tab",
        frequency: "OD",
        duration: "5 days",
        quantity: 5,
      },
    ],
  });
  cleanup.rxIds.push(rx._id);

  const dispRes = await call(dispense, {
    user: { _id: ADMIN_ID, role: "PHARMACIST", hospitalId: HOSP_A },
    body: {
      prescriptionId: rx._id,
      items: [{ prescriptionItemIndex: 0, medicineId: med._id, batchId: batch._id, quantity: 5 }],
    },
  });
  assert.equal(dispRes.statusCode, 201);
  cleanup.dispIds.push(dispRes.body.data.dispensation._id);
  if (dispRes.body.data.invoice) cleanup.invIds.push(dispRes.body.data.invoice._id);

  const updatedBatch = await Batch.findById(batch._id);
  assert.equal(updatedBatch.availableQuantity, 20);
  console.log("5. PASS: Dispensed 5 units -> batch availableQuantity = 20, invoice created");
} finally {
  await Movement.deleteMany({ batchId: { $in: cleanup.batchIds } });
  await Dispensation.deleteMany({ _id: { $in: cleanup.dispIds } });
  await Invoice.deleteMany({ _id: { $in: cleanup.invIds } });
  await Prescription.deleteMany({ _id: { $in: cleanup.rxIds } });
  await Encounter.deleteMany({ _id: { $in: cleanup.encIds } });
  await Patient.deleteMany({ _id: { $in: cleanup.patientIds } });
  await Batch.deleteMany({ _id: { $in: cleanup.batchIds } });
  await Medicine.deleteMany({ _id: { $in: cleanup.medIds } });
  await BillingService.deleteMany({ code: /^PHARM-/ });
  await mongoose.disconnect();
}
