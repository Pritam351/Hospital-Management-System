import mongoose from "mongoose";
const schema = new mongoose.Schema(
  {
    hospitalId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Hospital",
      required: true,
      index: true,
    },
    name: { type: String, required: true, trim: true },
    genericName: { type: String, trim: true, default: "" },
    brandName: { type: String, trim: true, default: "" },
    strength: { type: String, required: true, trim: true },
    dosageForm: { type: String, required: true, trim: true },
    manufacturer: { type: String, trim: true, default: "" },
    unit: { type: String, required: true, trim: true },
    category: { type: String, trim: true, default: "GENERAL" },
    description: { type: String, trim: true, default: "" },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);
schema.index(
  { hospitalId: 1, name: 1, strength: 1, dosageForm: 1, brandName: 1 },
  { unique: true }
);
export default mongoose.model("Medicine", schema);
