/**
 * Seed Script — Pharmacy Medicine Catalogue & Stock Batches
 *
 * Creates realistic demonstration medicines and initial stock batches
 * for each hospital tenant.
 * Safe to run multiple times: upserts medicines on (hospitalId, name) and
 * only creates batches when none exist for that medicine in that hospital.
 * Uses synthetic demonstration data only.
 */
import "dotenv/config";
import mongoose from "mongoose";

import connectDB from "../config/database.js";
import Hospital from "../modules/hospitals/hospitalModel.js";
import Medicine from "../modules/pharmacy/medicineModel.js";
import Batch from "../modules/pharmacy/medicineBatchModel.js";
import Movement from "../modules/pharmacy/stockMovementModel.js";

const MEDICINES = [
  {
    name: "Paracetamol",
    genericName: "Acetaminophen",
    strength: "500mg",
    dosageForm: "TABLET",
    unit: "Tab",
    manufacturer: "Cipla Ltd.",
    description: "Analgesic and antipyretic for pain and fever relief.",
    isActive: true,
    batch: { sellingPrice: 5, purchasePrice: 2.5, initialQuantity: 200 },
  },
  {
    name: "Amoxicillin",
    genericName: "Amoxicillin Trihydrate",
    strength: "500mg",
    dosageForm: "CAPSULE",
    unit: "Cap",
    manufacturer: "Sun Pharma",
    description: "Broad-spectrum aminopenicillin antibiotic.",
    isActive: true,
    batch: { sellingPrice: 15, purchasePrice: 8, initialQuantity: 150 },
  },
  {
    name: "Metformin",
    genericName: "Metformin Hydrochloride",
    strength: "500mg",
    dosageForm: "TABLET",
    unit: "Tab",
    manufacturer: "USV Ltd.",
    description: "First-line oral hypoglycaemic agent for type 2 diabetes.",
    isActive: true,
    batch: { sellingPrice: 8, purchasePrice: 4, initialQuantity: 200 },
  },
  {
    name: "Atorvastatin",
    genericName: "Atorvastatin Calcium",
    strength: "10mg",
    dosageForm: "TABLET",
    unit: "Tab",
    manufacturer: "Pfizer India",
    description: "HMG-CoA reductase inhibitor for dyslipidaemia management.",
    isActive: true,
    batch: { sellingPrice: 12, purchasePrice: 6, initialQuantity: 150 },
  },
  {
    name: "Omeprazole",
    genericName: "Omeprazole",
    strength: "20mg",
    dosageForm: "CAPSULE",
    unit: "Cap",
    manufacturer: "AstraZeneca",
    description: "Proton pump inhibitor for gastric acid suppression.",
    isActive: true,
    batch: { sellingPrice: 18, purchasePrice: 9, initialQuantity: 120 },
  },
  {
    name: "Cetirizine",
    genericName: "Cetirizine Hydrochloride",
    strength: "10mg",
    dosageForm: "TABLET",
    unit: "Tab",
    manufacturer: "Zydus Cadila",
    description: "Second-generation antihistamine for allergic rhinitis and urticaria.",
    isActive: true,
    batch: { sellingPrice: 6, purchasePrice: 3, initialQuantity: 180 },
  },
  {
    name: "Azithromycin",
    genericName: "Azithromycin Dihydrate",
    strength: "500mg",
    dosageForm: "TABLET",
    unit: "Tab",
    manufacturer: "Cipla Ltd.",
    description: "Macrolide antibiotic for respiratory and soft-tissue infections.",
    isActive: true,
    batch: { sellingPrice: 35, purchasePrice: 18, initialQuantity: 100 },
  },
  {
    name: "Ibuprofen",
    genericName: "Ibuprofen",
    strength: "400mg",
    dosageForm: "TABLET",
    unit: "Tab",
    manufacturer: "Abbott India",
    description: "NSAID for pain, fever and inflammation.",
    isActive: true,
    batch: { sellingPrice: 10, purchasePrice: 5, initialQuantity: 200 },
  },
  {
    name: "Levothyroxine",
    genericName: "Levothyroxine Sodium",
    strength: "50mcg",
    dosageForm: "TABLET",
    unit: "Tab",
    manufacturer: "Merck India",
    description: "Synthetic thyroid hormone replacement for hypothyroidism.",
    isActive: true,
    batch: { sellingPrice: 25, purchasePrice: 12, initialQuantity: 120 },
  },
  {
    name: "Amlodipine",
    genericName: "Amlodipine Besylate",
    strength: "5mg",
    dosageForm: "TABLET",
    unit: "Tab",
    manufacturer: "Pfizer India",
    description: "Calcium channel blocker for hypertension and angina.",
    isActive: true,
    batch: { sellingPrice: 10, purchasePrice: 5, initialQuantity: 150 },
  },
];

const SYSTEM_USER_ID = new mongoose.Types.ObjectId("000000000000000000000001");

const seed = async () => {
  await connectDB();

  const hospitals = await Hospital.find({ isActive: true }).select("_id name code");
  if (!hospitals.length) {
    console.error("No active hospitals found. Run the main seed script first.");
    process.exit(1);
  }

  for (const hospital of hospitals) {
    console.log(`\n── Seeding pharmacy for: ${hospital.name} (${hospital.code})`);

    for (const med of MEDICINES) {
      // Upsert medicine
      const medicine = await Medicine.findOneAndUpdate(
        { hospitalId: hospital._id, name: med.name },
        {
          $setOnInsert: {
            hospitalId: hospital._id,
            name: med.name,
            genericName: med.genericName,
            strength: med.strength,
            dosageForm: med.dosageForm,
            unit: med.unit,
            manufacturer: med.manufacturer,
            description: med.description,
            isActive: med.isActive,
          },
        },
        { upsert: true, returnDocument: "after" }
      );

      // Only create a batch if none exists for this medicine in this hospital
      const existingBatch = await Batch.findOne({
        hospitalId: hospital._id,
        medicineId: medicine._id,
      });

      if (!existingBatch) {
        const expiry = new Date();
        expiry.setFullYear(expiry.getFullYear() + 2); // 2 years from now

        const batchNumber = `BCH-${med.name.substring(0, 3).toUpperCase()}-${Date.now().toString().slice(-6)}`;

        const batch = await Batch.create({
          hospitalId: hospital._id,
          medicineId: medicine._id,
          batchNumber,
          expiryDate: expiry,
          purchasePrice: med.batch.purchasePrice,
          sellingPrice: med.batch.sellingPrice,
          initialQuantity: med.batch.initialQuantity,
          availableQuantity: med.batch.initialQuantity,
          recalled: false,
        });

        await Movement.create({
          hospitalId: hospital._id,
          batchId: batch._id,
          medicineId: medicine._id,
          type: "RECEIPT",
          quantity: batch.initialQuantity,
          reason: "Initial stock — seed script",
          performedBy: SYSTEM_USER_ID,
        });

        console.log(
          `  ✅ ${med.name} ${med.strength} — Batch ${batchNumber} · ${med.batch.initialQuantity} units @ ₹${med.batch.sellingPrice}`
        );
      } else {
        console.log(`  ⏭  ${med.name} ${med.strength} — batch already exists, skipping`);
      }
    }
  }

  await mongoose.connection.close();
  console.log("\n✅ Pharmacy seed complete.");
};

seed().catch((err) => {
  console.error("Seed failed:", err.message);
  process.exit(1);
});
