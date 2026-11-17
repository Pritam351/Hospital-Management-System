import mongoose from "mongoose";

const statuses = ["PENDING", "VERIFIED", "REJECTED", "SUSPENDED"];

const validId = (value) => typeof value === "string" && mongoose.Types.ObjectId.isValid(value);

export const validateHospital = (req, res, next) => {
  const { name, code, email, phone } = req.body;
  if (typeof name !== "string" || !name.trim() || name.trim().length > 150) {
    return res.status(400).json({ success: false, message: "Valid hospital name is required" });
  }
  if (!/^[A-Za-z0-9_-]{2,20}$/.test(code || "")) {
    return res.status(400).json({
      success: false,
      message: "Hospital code must be 2–20 letters, numbers, hyphens or underscores",
    });
  }
  if (typeof email !== "string" || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
    return res.status(400).json({ success: false, message: "Valid hospital email is required" });
  }
  if (typeof phone !== "string" || !phone.trim() || phone.trim().length > 20) {
    return res.status(400).json({ success: false, message: "Valid hospital phone is required" });
  }
  next();
};

export const validateHospitalUpdate = (req, res, next) => {
  const allowed = ["name", "email", "phone", "address", "isActive"];
  if (
    !Object.keys(req.body).length ||
    Object.keys(req.body).some((key) => !allowed.includes(key))
  ) {
    return res
      .status(400)
      .json({ success: false, message: "Provide permitted hospital fields only" });
  }
  next();
};

export const validateHospitalStatus = (req, res, next) => {
  if (!statuses.includes(req.body.status)) {
    return res.status(400).json({ success: false, message: "Invalid hospital status" });
  }
  next();
};

export const validateObjectId = (req, res, next) => {
  if (!validId(req.params.id)) {
    return res.status(400).json({ success: false, message: "Invalid hospital ID" });
  }
  next();
};
