import mongoose from "mongoose";
const schema = new mongoose.Schema(
  {
    hospitalId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Hospital",
      required: true,
      index: true,
    },
    paymentNumber: { type: String, required: true, unique: true },
    invoiceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Invoice",
      required: true,
      index: true,
    },
    patientId: { type: mongoose.Schema.Types.ObjectId, ref: "Patient", required: true },
    amount: { type: Number, min: 0, required: true },
    method: {
      type: String,
      enum: ["CASH", "CARD", "UPI", "BANK_TRANSFER", "OTHER"],
      required: true,
    },
    referenceNumber: { type: String, trim: true, default: "" },
    receivedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    status: {
      type: String,
      enum: ["COMPLETED", "REFUNDED", "PARTIALLY_REFUNDED"],
      default: "COMPLETED",
    },
    refunds: [
      {
        amount: { type: Number, min: 0 },
        reason: String,
        authorisedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
        refundedAt: { type: Date, default: Date.now },
      },
    ],
  },
  { timestamps: true }
);
export default mongoose.model("Payment", schema);
