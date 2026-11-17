import mongoose from "mongoose";
const schema = new mongoose.Schema(
  {
    hospitalId: { type: mongoose.Schema.Types.ObjectId, ref: "Hospital", required: true },
    orderId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "LaboratoryOrder",
      required: true,
      index: true,
    },
    testId: { type: mongoose.Schema.Types.ObjectId, ref: "LaboratoryTest", required: true },
    value: { type: String, required: true },
    units: { type: String, default: "" },
    referenceRange: { type: String, default: "" },
    abnormalFlag: { type: String, enum: ["NORMAL", "LOW", "HIGH", "CRITICAL", ""], default: "" },
    technicianNotes: { type: String, default: "" },
    status: { type: String, enum: ["ENTERED", "VERIFIED", "RELEASED"], default: "ENTERED" },
    enteredBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    verifiedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    releasedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    history: [
      {
        action: String,
        by: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
        at: { type: Date, default: Date.now },
      },
    ],
  },
  { timestamps: true }
);
schema.index({ orderId: 1, testId: 1 }, { unique: true });
export default mongoose.model("LaboratoryResult", schema);
