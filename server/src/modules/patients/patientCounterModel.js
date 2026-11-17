import mongoose from "mongoose";

const patientCounterSchema = new mongoose.Schema({
  hospitalId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Hospital",
    required: true,
    unique: true,
  },
  sequence: { type: Number, default: 0 },
});

export default mongoose.model("PatientCounter", patientCounterSchema);
