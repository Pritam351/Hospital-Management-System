
import mongoose from "mongoose";

const doctorProfileSchema = new mongoose.Schema(
  {
    hospitalId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Hospital",
      required: [true, "Hospital ID is required"],
      index: true,
    },

    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: [true, "Doctor user ID is required"],
      unique: true,
    },

    departmentIds: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Department",
      },
    ],

    registrationNumber: {
      type: String,
      required: [true, "Medical registration number is required"],
      trim: true,
      uppercase: true,
    },

    specialisation: {
      type: String,
      required: [true, "Doctor specialisation is required"],
      trim: true,
      maxlength: 100,
    },

    qualifications: [
      {
        type: String,
        trim: true,
      },
    ],

    experienceYears: {
      type: Number,
      min: 0,
      default: 0,
    },

    consultationFee: {
      type: Number,
      min: 0,
      default: 0,
    },

    bio: {
      type: String,
      trim: true,
      default: "",
      maxlength: 1000,
    },

    approvalStatus: {
      type: String,
      enum: ["PENDING", "APPROVED", "REJECTED"],
      default: "PENDING",
    },

    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
  }
);

// A medical registration number must be unique within a hospital.
doctorProfileSchema.index(
  { hospitalId: 1, registrationNumber: 1 },
  { unique: true }
);

const DoctorProfile = mongoose.model(
  "DoctorProfile",
  doctorProfileSchema
);

export default DoctorProfile;
