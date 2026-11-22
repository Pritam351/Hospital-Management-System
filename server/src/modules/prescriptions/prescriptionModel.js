import mongoose from "mongoose";
const itemSchema = new mongoose.Schema(
  {
    medicineName: { type: String, required: true, trim: true },
    strength: { type: String, trim: true, default: "" },
    dosage: { type: String, required: true, trim: true },
    frequency: { type: String, required: true, trim: true },
    duration: { type: String, required: true, trim: true },
    route: { type: String, trim: true, default: "ORAL" },
    quantity: { type: Number, required: true, min: 1 },
    instructions: { type: String, trim: true, default: "" },
  },
  { _id: false }
);
const schema = new mongoose.Schema(
  {
    hospitalId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Hospital",
      required: true,
      index: true,
    },
    encounterId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Encounter",
      required: true,
      index: true,
    },
    patientId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Patient",
      required: true,
      index: true,
    },
    doctorId: { type: mongoose.Schema.Types.ObjectId, ref: "DoctorProfile", required: true },
    prescriptionNumber: { type: String, required: true, unique: true },
    items: {
      type: [itemSchema],
      validate: [(items) => items.length > 0, "At least one medicine is required"],
    },
    status: {
      type: String,
      enum: ["DRAFT", "SIGNED", "ACTIVE", "PARTIALLY_DISPENSED", "DISPENSED", "CANCELLED"],
      default: "DRAFT",
    },
    notes: { type: String, trim: true, maxlength: 2000, default: "" },
    signedAt: { type: Date, default: null },
  },
  { timestamps: true }
);
schema.index({ hospitalId: 1, patientId: 1, createdAt: -1 });
export default mongoose.model("Prescription", schema);
