import mongoose from "mongoose";

const timeRange = {
  start: { type: String, required: true, match: /^([01]\d|2[0-3]):[0-5]\d$/ },
  end: { type: String, required: true, match: /^([01]\d|2[0-3]):[0-5]\d$/ },
};
const scheduleSchema = new mongoose.Schema(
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
    weekly: [
      {
        day: { type: Number, required: true, min: 0, max: 6 },
        ...timeRange,
        slotDuration: { type: Number, required: true, min: 5, max: 240 },
        breaks: [timeRange],
      },
    ],
    exceptions: [
      {
        date: { type: Date, required: true },
        type: { type: String, enum: ["LEAVE", "HOLIDAY", "CUSTOM_HOURS"], required: true },
        start: String,
        end: String,
      },
    ],
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);
scheduleSchema.index({ hospitalId: 1, doctorId: 1, isActive: 1 });
export default mongoose.model("DoctorSchedule", scheduleSchema);
