import mongoose from "mongoose";

/**
 * Patient portal activation token.
 *
 * Only the SHA-256 hash of the raw token is stored here.
 * The raw token is returned once and never stored.
 *
 * A token is single-use: once activated it is deleted.
 * Stale/expired tokens are cleaned up on first activation attempt.
 */
const activationTokenSchema = new mongoose.Schema(
  {
    // The User account this token activates.
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },

    // Hospital the user belongs to — prevents cross-tenant activation.
    hospitalId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Hospital",
      required: true,
    },

    // SHA-256 hash of the raw activation secret. Never the raw token.
    tokenHash: {
      type: String,
      required: true,
      unique: true,
    },

    // Token is valid until this timestamp.
    expiresAt: {
      type: Date,
      required: true,
    },

    // Count failed verification attempts to prevent brute force.
    attempts: {
      type: Number,
      default: 0,
    },
  },
  {
    timestamps: true,
  }
);

// Allow MongoDB to auto-expire documents once the token's TTL is reached.
activationTokenSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

const ActivationToken = mongoose.model("ActivationToken", activationTokenSchema);

export default ActivationToken;
