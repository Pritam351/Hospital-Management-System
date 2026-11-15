
import mongoose from "mongoose";

const staffProfileSchema = new mongoose.Schema(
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
      required: [true, "Staff user ID is required"],
      unique: true,
    },

    employeeId: {
      type: String,
      required: [true, "Employee ID is required"],
      uppercase: true,
      trim: true,
    },

    departmentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Department",
      default: null,
    },

    designation: {
      type: String,
      required: [true, "Staff designation is required"],
      trim: true,
      maxlength: 100,
    },

    employmentType: {
      type: String,
      enum: ["FULL_TIME", "PART_TIME", "CONTRACT", "TEMPORARY"],
      default: "FULL_TIME",
    },

    joiningDate: {
      type: Date,
      default: null,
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

// Employee IDs are unique within each hospital.
staffProfileSchema.index(
  { hospitalId: 1, employeeId: 1 },
  { unique: true }
);

const StaffProfile = mongoose.model(
  "StaffProfile",
  staffProfileSchema
);

export default StaffProfile;
