/**
 * Seed Script — Laboratory Test Catalogue
 *
 * Creates realistic demonstration laboratory tests for each hospital tenant.
 * Safe to run multiple times: uses upsert on (hospitalId, code) unique index.
 * Uses synthetic demonstration data only.
 */
import "dotenv/config";
import mongoose from "mongoose";

import connectDB from "../config/database.js";
import Hospital from "../modules/hospitals/hospitalModel.js";
import LaboratoryTest from "../modules/laboratory/laboratoryTestModel.js";

const catalogueTemplates = [
  {
    name: "Complete Blood Count (CBC)",
    code: "CBC",
    category: "HAEMATOLOGY",
    description:
      "Full blood count panel measuring red cells, white cells, haemoglobin, haematocrit, and platelets.",
    sampleType: "Whole Blood (EDTA)",
    preparationInstructions: "No special preparation required.",
    price: 250,
    referenceRange: "RBC: 4.5-5.5 M/µL | WBC: 4.5-11.0 K/µL | Hb: 12-17 g/dL | Plt: 150-400 K/µL",
    isActive: true,
  },
  {
    name: "Blood Glucose — Fasting",
    code: "FBS",
    category: "BIOCHEMISTRY",
    description: "Fasting blood glucose level to screen for diabetes mellitus and pre-diabetes.",
    sampleType: "Serum / Plasma",
    preparationInstructions:
      "Patient must fast for a minimum of 8 hours prior to sample collection. Water is permitted.",
    price: 80,
    referenceRange: "Normal: 70-99 mg/dL | Pre-diabetic: 100-125 mg/dL | Diabetic: ≥126 mg/dL",
    isActive: true,
  },
  {
    name: "Glycated Haemoglobin (HbA1c)",
    code: "HBA1C",
    category: "BIOCHEMISTRY",
    description:
      "3-month average blood glucose level, used for long-term diabetes monitoring and diagnosis.",
    sampleType: "Whole Blood (EDTA)",
    preparationInstructions: "No fasting required.",
    price: 350,
    referenceRange: "Normal: <5.7% | Pre-diabetic: 5.7-6.4% | Diabetic: ≥6.5%",
    isActive: true,
  },
  {
    name: "Lipid Profile",
    code: "LIPID",
    category: "BIOCHEMISTRY",
    description:
      "Comprehensive panel measuring total cholesterol, LDL, HDL, VLDL, and triglycerides.",
    sampleType: "Serum",
    preparationInstructions:
      "Patient must fast for 10-12 hours prior to sample collection. Only water permitted.",
    price: 400,
    referenceRange:
      "Total Chol: <200 mg/dL | LDL: <100 mg/dL | HDL: >40 mg/dL (M) >50 mg/dL (F) | TG: <150 mg/dL",
    isActive: true,
  },
  {
    name: "Liver Function Test (LFT)",
    code: "LFT",
    category: "BIOCHEMISTRY",
    description:
      "Panel assessing liver health: bilirubin, AST, ALT, alkaline phosphatase, albumin and total protein.",
    sampleType: "Serum",
    preparationInstructions: "Fasting for 4-6 hours preferred but not mandatory.",
    price: 500,
    referenceRange:
      "Total Bilirubin: 0.1-1.2 mg/dL | AST: 10-40 U/L | ALT: 7-56 U/L | ALP: 44-147 U/L | Albumin: 3.4-5.4 g/dL",
    isActive: true,
  },
  {
    name: "Kidney Function Test (KFT)",
    code: "KFT",
    category: "BIOCHEMISTRY",
    description:
      "Panel evaluating kidney function: serum creatinine, blood urea nitrogen, uric acid and electrolytes.",
    sampleType: "Serum",
    preparationInstructions:
      "No special preparation required. Avoid heavy protein meal 24 hours before.",
    price: 450,
    referenceRange:
      "Creatinine: 0.6-1.2 mg/dL (M) 0.5-1.1 mg/dL (F) | BUN: 7-20 mg/dL | Uric Acid: 3.5-7.2 mg/dL",
    isActive: true,
  },
  {
    name: "Thyroid Profile — TSH",
    code: "TSH",
    category: "ENDOCRINOLOGY",
    description: "Thyroid stimulating hormone level for primary screening of thyroid function.",
    sampleType: "Serum",
    preparationInstructions: "No fasting required. Sample can be collected at any time of day.",
    price: 300,
    referenceRange: "Normal: 0.4-4.0 mIU/L",
    isActive: true,
  },
  {
    name: "Urine Routine Examination",
    code: "URE",
    category: "URINALYSIS",
    description:
      "Dipstick and microscopy analysis of urine for infection, kidney disease and metabolic disorders.",
    sampleType: "Midstream Urine (MSU)",
    preparationInstructions:
      "Collect midstream urine sample in a sterile container. First morning sample is preferred.",
    price: 120,
    referenceRange:
      "pH: 4.5-8.0 | Protein: Negative | Glucose: Negative | WBC: <5/HPF | RBC: <3/HPF",
    isActive: true,
  },
  {
    name: "Erythrocyte Sedimentation Rate (ESR)",
    code: "ESR",
    category: "HAEMATOLOGY",
    description: "Non-specific inflammatory marker measuring the rate of red cell sedimentation.",
    sampleType: "Whole Blood (EDTA)",
    preparationInstructions: "No special preparation required.",
    price: 100,
    referenceRange: "Male: 0-15 mm/hr | Female: 0-20 mm/hr | Elderly: up to 30 mm/hr",
    isActive: true,
  },
  {
    name: "C-Reactive Protein (CRP)",
    code: "CRP",
    category: "IMMUNOLOGY",
    description:
      "Acute-phase inflammatory protein used to detect and monitor infection or inflammation.",
    sampleType: "Serum",
    preparationInstructions: "No special preparation required.",
    price: 200,
    referenceRange: "Normal: <10 mg/L | High sensitivity CRP (hs-CRP): <1.0 mg/L (low risk)",
    isActive: true,
  },
];

const seedLabTests = async () => {
  try {
    await connectDB();

    const hospitals = await Hospital.find({ status: "VERIFIED", isActive: true });

    if (!hospitals.length) {
      console.log("No verified hospitals found. Run seed:hospitals first.");
      return;
    }

    let createdCount = 0;
    let skippedCount = 0;

    for (const hospital of hospitals) {
      console.log(`\nProcessing: ${hospital.name} (${hospital.code})`);

      for (const template of catalogueTemplates) {
        const result = await LaboratoryTest.updateOne(
          { hospitalId: hospital._id, code: template.code },
          {
            $setOnInsert: {
              ...template,
              hospitalId: hospital._id,
            },
          },
          { upsert: true }
        );

        if (result.upsertedCount > 0) {
          console.log(`  ✓ Created: ${template.name} (${template.code})`);
          createdCount++;
        } else {
          console.log(`  — Already exists: ${template.name} (${template.code})`);
          skippedCount++;
        }
      }
    }

    console.log("\n─────────────────────────────────────────────");
    console.log(`Laboratory test seeding completed.`);
    console.log(`  Created : ${createdCount} tests`);
    console.log(`  Skipped : ${skippedCount} tests (already exist)`);
    console.log(`  Hospitals: ${hospitals.length}`);
    console.log("─────────────────────────────────────────────");
  } catch (error) {
    console.error("Laboratory test seeding failed:", error.message);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
    console.log("MongoDB connection closed.");
  }
};

seedLabTests();
