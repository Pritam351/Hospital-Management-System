import mongoose from "mongoose";

export const validObjectId = (value) =>
  typeof value === "string" && mongoose.Types.ObjectId.isValid(value);

export const validatePatient = (req, res, next) => {
  const { firstName, phone, dateOfBirth } = req.body;
  if (typeof firstName !== "string" || !firstName.trim() || firstName.trim().length > 60) {
    return res.status(400).json({ success: false, message: "Valid first name is required" });
  }
  if (typeof phone !== "string" || !phone.trim() || phone.trim().length > 20) {
    return res.status(400).json({ success: false, message: "Valid phone number is required" });
  }
  if (dateOfBirth && Number.isNaN(Date.parse(dateOfBirth))) {
    return res.status(400).json({ success: false, message: "Invalid date of birth" });
  }
  next();
};

export const validatePatientId = (req, res, next) =>
  validObjectId(req.params.id)
    ? next()
    : res.status(400).json({ success: false, message: "Invalid patient ID" });
