
import mongoose from "mongoose";

const auditLogSchema = new mongoose.Schema(
  {
    hospitalId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Hospital",
      default: null,
      index: true,
    },

    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: [true, "Actor user ID is required"],
      index: true,
    },

    action: {
      type: String,
      required: [true, "Audit action is required"],
      trim: true,
    },

    resource: {
      type: String,
      required: [true, "Resource name is required"],
      trim: true,
    },

    resourceId: {
      type: mongoose.Schema.Types.ObjectId,
      default: null,
    },

    description: {
      type: String,
      trim: true,
      default: "",
    },

    ipAddress: {
      type: String,
      default: null,
    },

    userAgent: {
      type: String,
      default: null,
    },

    requestId: {
      type: String,
      default: null,
      index: true,
    },

    metadata: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
  },
  {
    timestamps: true,
  }
);

// Useful for retrieving a hospital's audit history.
auditLogSchema.index({ hospitalId: 1, createdAt: -1 });

// Useful for retrieving a user's activity history.
auditLogSchema.index({ userId: 1, createdAt: -1 });

const AuditLog = mongoose.model("AuditLog", auditLogSchema);

export default AuditLog;
