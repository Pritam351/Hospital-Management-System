import mongoose from "mongoose";
const schema = new mongoose.Schema(
  {
    hospitalId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Hospital",
      required: true,
      index: true,
    },
    batchId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "MedicineBatch",
      required: true,
      index: true,
    },
    medicineId: { type: mongoose.Schema.Types.ObjectId, ref: "Medicine", required: true },
    type: { type: String, enum: ["RECEIPT", "ADJUSTMENT", "DISPENSE", "RETURN"], required: true },
    quantity: { type: Number, required: true },
    reason: { type: String, trim: true, default: "" },
    performedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    referenceId: { type: mongoose.Schema.Types.ObjectId, default: null },
  },
  { timestamps: true }
);
export default mongoose.model("StockMovement", schema);
