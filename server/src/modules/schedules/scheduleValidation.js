import mongoose from "mongoose";

const validId = (value) => typeof value === "string" && mongoose.Types.ObjectId.isValid(value);

export const validateDoctorId = (req, res, next) => {
  if (!validId(req.params.doctorId)) {
    return res.status(400).json({ success: false, message: "Invalid doctor ID" });
  }
  next();
};

export const validateScheduleParams = (req, res, next) => {
  if (!validId(req.params.doctorId)) {
    return res.status(400).json({ success: false, message: "Invalid doctor ID" });
  }
  if (req.params.scheduleId && !validId(req.params.scheduleId)) {
    return res.status(400).json({ success: false, message: "Invalid schedule ID" });
  }
  next();
};
