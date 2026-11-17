import mongoose from "mongoose";
const schema = new mongoose.Schema(
  {
    hospitalId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Hospital",
      required: true,
      index: true,
    },
    code: { type: String, required: true, uppercase: true, trim: true },
    name: { type: String, required: true, trim: true },
    category: { type: String, required: true, trim: true },
    description: { type: String, default: "" },
    price: { type: Number, min: 0, required: true },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);
schema.index({ hospitalId: 1, code: 1 }, { unique: true });
export default mongoose.model("BillingService", schema);
