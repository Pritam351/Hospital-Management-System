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
    sampleIdentifier: { type: String, required: true, uppercase: true },
    sampleType: { type: String, required: true },
    collectedAt: { type: Date, default: Date.now },
    collectedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    status: {
      type: String,
      enum: ["COLLECTED", "RECEIVED", "PROCESSING", "REJECTED"],
      default: "COLLECTED",
    },
    rejectionReason: { type: String, default: "" },
  },
  { timestamps: true }
);
schema.index({ hospitalId: 1, sampleIdentifier: 1 }, { unique: true });
export default mongoose.model("LaboratorySample", schema);
