import mongoose from "mongoose";
const schema = new mongoose.Schema(
  {
    hospitalId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Hospital",
      required: true,
      index: true,
    },
    medicineId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Medicine",
      required: true,
      index: true,
    },
    batchNumber: { type: String, required: true, uppercase: true, trim: true },
    manufacturer: { type: String, trim: true, default: "" },
    manufacturingDate: Date,
    expiryDate: { type: Date, required: true },
    purchasePrice: { type: Number, min: 0, required: true },
    sellingPrice: { type: Number, min: 0, required: true },
    initialQuantity: { type: Number, min: 0, required: true },
    availableQuantity: { type: Number, min: 0, required: true },
    recalled: { type: Boolean, default: false },
  },
  { timestamps: true }
);
schema.index({ hospitalId: 1, medicineId: 1, batchNumber: 1 }, { unique: true });
schema.index({ hospitalId: 1, expiryDate: 1 });
export default mongoose.model("MedicineBatch", schema);
