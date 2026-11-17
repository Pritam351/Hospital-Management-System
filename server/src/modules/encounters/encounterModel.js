import mongoose from "mongoose";
const encounterSchema = new mongoose.Schema(
  {
    hospitalId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Hospital",
      required: true,
      index: true,
    },
    appointmentId: { type: mongoose.Schema.Types.ObjectId, ref: "Appointment", required: true },
    patientId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Patient",
      required: true,
      index: true,
    },
    doctorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "DoctorProfile",
      required: true,
      index: true,
    },
    encounterNumber: { type: String, required: true, unique: true },
    occurredAt: { type: Date, default: Date.now },
    chiefComplaint: { type: String, trim: true, maxlength: 1000, default: "" },
    symptoms: [{ type: String, trim: true }],
    medicalHistory: { type: String, trim: true, maxlength: 5000, default: "" },
    allergies: [{ type: String, trim: true }],
    vitals: {
      temperature: Number,
      heartRate: Number,
      bloodPressure: String,
      respiratoryRate: Number,
      oxygenSaturation: Number,
      weight: Number,
      height: Number,
    },
    examinationNotes: { type: String, trim: true, maxlength: 5000, default: "" },
    status: {
      type: String,
      enum: ["DRAFT", "IN_PROGRESS", "COMPLETED", "SIGNED", "CANCELLED"],
      default: "DRAFT",
    },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  },
  { timestamps: true }
);
encounterSchema.index(
  { appointmentId: 1 },
  {
    unique: true,
    partialFilterExpression: { status: { $in: ["DRAFT", "IN_PROGRESS", "COMPLETED", "SIGNED"] } },
  }
);
encounterSchema.index({ hospitalId: 1, patientId: 1, occurredAt: -1 });
export default mongoose.model("Encounter", encounterSchema);
