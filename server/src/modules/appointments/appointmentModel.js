import mongoose from "mongoose";
const activeStatuses = [
  "PENDING",
  "CONFIRMED",
  "CHECKED_IN",
  "IN_PROGRESS",
  "COMPLETED",
  "NO_SHOW",
];
const appointmentSchema = new mongoose.Schema(
  {
    hospitalId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Hospital",
      required: true,
      index: true,
    },
    doctorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "DoctorProfile",
      required: true,
      index: true,
    },
    patientId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Patient",
      required: true,
      index: true,
    },
    startAt: { type: Date, required: true },
    endAt: { type: Date, required: true },
    status: { type: String, enum: [...activeStatuses, "CANCELLED"], default: "PENDING" },
    reason: { type: String, trim: true, maxlength: 500, default: "" },
    cancellationReason: { type: String, trim: true, maxlength: 500, default: "" },
    cancelledBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    cancelledAt: { type: Date, default: null },
    completedAt: { type: Date, default: null },
    // Public appointment requests are intentionally unauthenticated; authenticated
    // workflow appointments retain their actor reference.
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
  },
  { timestamps: true }
);
appointmentSchema.index(
  { doctorId: 1, startAt: 1 },
  { unique: true, partialFilterExpression: { status: { $in: activeStatuses } } }
);
appointmentSchema.index(
  { patientId: 1, startAt: 1 },
  { unique: true, partialFilterExpression: { status: { $in: activeStatuses } } }
);
appointmentSchema.index({ hospitalId: 1, doctorId: 1, startAt: 1 });
export default mongoose.model("Appointment", appointmentSchema);
