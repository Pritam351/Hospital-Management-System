import mongoose from "mongoose";
const item = new mongoose.Schema(
  {
    prescriptionItemIndex: { type: Number, required: true },
    medicineId: { type: mongoose.Schema.Types.ObjectId, ref: "Medicine", required: true },
    batchId: { type: mongoose.Schema.Types.ObjectId, ref: "MedicineBatch", required: true },
    quantity: { type: Number, min: 1, required: true },
    unitPrice: { type: Number, min: 0, required: true },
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
    dispensationNumber: { type: String, unique: true, required: true },
    prescriptionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Prescription",
      required: true,
      index: true,
    },
    patientId: { type: mongoose.Schema.Types.ObjectId, ref: "Patient", required: true },
    pharmacistId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    items: [item],
    total: { type: Number, min: 0, required: true },
    status: { type: String, enum: ["COMPLETED", "PARTIAL", "CANCELLED"], default: "COMPLETED" },
    dispensedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);
export default mongoose.model("Dispensation", schema);
