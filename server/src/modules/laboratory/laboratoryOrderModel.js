import mongoose from "mongoose";
const testItem = new mongoose.Schema(
  {
    testId: { type: mongoose.Schema.Types.ObjectId, ref: "LaboratoryTest", required: true },
    name: String,
    code: String,
    sampleType: String,
    price: Number,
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
    orderNumber: { type: String, unique: true, required: true },
    patientId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Patient",
      required: true,
      index: true,
    },
    encounterId: { type: mongoose.Schema.Types.ObjectId, ref: "Encounter", required: true },
    doctorId: { type: mongoose.Schema.Types.ObjectId, ref: "DoctorProfile", required: true },
    tests: {
      type: [testItem],
      validate: [(items) => items.length > 0, "At least one test is required"],
    },
    priority: { type: String, enum: ["ROUTINE", "URGENT", "STAT"], default: "ROUTINE" },
    status: {
      type: String,
      enum: [
        "ORDERED",
        "SAMPLE_COLLECTED",
        "PROCESSING",
        "RESULT_ENTERED",
        "VERIFIED",
        "RELEASED",
        "CANCELLED",
        "REJECTED",
      ],
      default: "ORDERED",
    },
    clinicalNotes: { type: String, trim: true, default: "" },
    orderedAt: { type: Date, default: Date.now },
    cancellationReason: { type: String, default: "" },
    billingInvoiceId: { type: mongoose.Schema.Types.ObjectId, ref: "Invoice", default: null },
  },
  { timestamps: true }
);
schema.index({ hospitalId: 1, patientId: 1, createdAt: -1 });
export default mongoose.model("LaboratoryOrder", schema);
