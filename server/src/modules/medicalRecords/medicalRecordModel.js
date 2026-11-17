import mongoose from "mongoose";
const amendmentSchema = new mongoose.Schema(
  {
    authorId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    reason: { type: String, required: true, trim: true, maxlength: 1000 },
    amendedAt: { type: Date, default: Date.now },
    priorContent: { type: mongoose.Schema.Types.Mixed, required: true },
    updatedContent: { type: mongoose.Schema.Types.Mixed, required: true },
  },
  { _id: true }
);
const recordSchema = new mongoose.Schema(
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
      unique: true,
    },
    patientId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Patient",
      required: true,
      index: true,
    },
    doctorId: { type: mongoose.Schema.Types.ObjectId, ref: "DoctorProfile", required: true },
    diagnoses: [
      {
        name: { type: String, required: true, trim: true },
        code: { type: String, trim: true, default: "" },
      },
    ],
    treatmentPlan: { type: String, trim: true, maxlength: 5000, default: "" },
    clinicalNotes: { type: String, trim: true, maxlength: 10000, default: "" },
    observations: { type: String, trim: true, maxlength: 5000, default: "" },
    followUp: { type: String, trim: true, maxlength: 2000, default: "" },
    status: { type: String, enum: ["DRAFT", "SIGNED"], default: "DRAFT" },
    signedAt: { type: Date, default: null },
    amendments: [amendmentSchema],
  },
  { timestamps: true }
);
recordSchema.index({ hospitalId: 1, patientId: 1, createdAt: -1 });
export default mongoose.model("MedicalRecord", recordSchema);
