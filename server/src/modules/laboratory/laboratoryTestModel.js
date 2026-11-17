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
    code: { type: String, required: true, trim: true, uppercase: true },
    category: { type: String, trim: true, default: "GENERAL" },
    description: { type: String, trim: true, default: "" },
    sampleType: { type: String, required: true, trim: true },
    preparationInstructions: { type: String, trim: true, default: "" },
    price: { type: Number, min: 0, default: 0 },
    referenceRange: { type: String, trim: true, default: "" },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);
schema.index({ hospitalId: 1, code: 1 }, { unique: true });
export default mongoose.model("LaboratoryTest", schema);
