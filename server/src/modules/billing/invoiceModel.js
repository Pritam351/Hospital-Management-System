import mongoose from "mongoose";
const item = new mongoose.Schema(
  {
    description: String,
    serviceId: { type: mongoose.Schema.Types.ObjectId, ref: "BillingService", default: null },
    sourceType: { type: String, default: "" },
    sourceId: { type: mongoose.Schema.Types.ObjectId, default: null },
    quantity: { type: Number, min: 1, required: true },
    unitPrice: { type: Number, min: 0, required: true },
    discount: { type: Number, min: 0, default: 0 },
    taxRate: { type: Number, min: 0, default: 0 },
    lineTotal: { type: Number, min: 0, required: true },
  },
  { _id: false }
);
const schema = new mongoose.Schema(
  {
    hospitalId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Hospital",
      required: true,
      index: true,
    },
    invoiceNumber: { type: String, required: true },
    patientId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Patient",
      required: true,
      index: true,
    },
    encounterId: { type: mongoose.Schema.Types.ObjectId, ref: "Encounter", default: null },
    items: [item],
    subtotal: { type: Number, required: true },
    discountTotal: { type: Number, required: true },
    taxTotal: { type: Number, required: true },
    total: { type: Number, required: true },
    paidAmount: { type: Number, default: 0 },
    outstandingBalance: { type: Number, required: true },
    status: {
      type: String,
      enum: ["DRAFT", "ISSUED", "PARTIALLY_PAID", "PAID", "CANCELLED", "REFUNDED"],
      default: "DRAFT",
    },
    dueDate: Date,
  },
  { timestamps: true }
);
schema.index({ hospitalId: 1, invoiceNumber: 1 }, { unique: true });
schema.index({ hospitalId: 1, "items.sourceType": 1, "items.sourceId": 1 });
export default mongoose.model("Invoice", schema);
