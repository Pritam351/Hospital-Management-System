
import mongoose from "mongoose";

const departmentSchema = new mongoose.Schema(
  {
    hospitalId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Hospital",
      required: [true, "Hospital ID is required"],
      index: true,
    },

    name: {
      type: String,
      required: [true, "Department name is required"],
      trim: true,
      maxlength: 100,
    },

    code: {
      type: String,
      required: [true, "Department code is required"],
      uppercase: true,
      trim: true,
      maxlength: 20,
    },

    description: {
      type: String,
      trim: true,
      default: "",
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

// A department code must be unique within its hospital.
departmentSchema.index(
  { hospitalId: 1, code: 1 },
  { unique: true }
);

const Department = mongoose.model("Department", departmentSchema);

export default Department;
