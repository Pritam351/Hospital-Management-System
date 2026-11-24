import mongoose from "mongoose";
import DoctorSchedule from "./doctorScheduleModel.js";
import DoctorProfile from "../doctors/doctorProfileModel.js";
import Appointment from "../appointments/appointmentModel.js";
import { buildTenantFilter } from "../../middleware/tenantScope.js";
import { httpError } from "../../utils/httpError.js";
import { writeAuditLog } from "../../utils/audit.js";
const scope = (req, filter = {}) => buildTenantFilter(req.user, filter);

const checkDoctor = async (req, { requireApproved = false } = {}) => {
  const doctorId = req.params.doctorId;
  if (!doctorId || !mongoose.Types.ObjectId.isValid(doctorId)) {
    throw httpError(400, "Invalid doctor ID");
  }

  // Obtain hospitalId from authenticated user context and validate
  if (req.user.role !== "SUPER_ADMIN") {
    const hospitalId = req.user.hospitalId;
    if (!hospitalId || !mongoose.Types.ObjectId.isValid(hospitalId)) {
      throw httpError(400, "Invalid hospital ID");
    }
  }

  const doctor = await DoctorProfile.findById(doctorId);
  if (!doctor) {
    throw httpError(404, "Doctor not found");
  }

  // Verify that the doctor belongs to the authenticated hospital
  if (
    req.user.role !== "SUPER_ADMIN" &&
    String(doctor.hospitalId) !== String(req.user.hospitalId)
  ) {
    throw httpError(403, "Access restricted to assigned hospital");
  }

  // Verify that the doctor is active and approved when required (e.g. for booking availability)
  if (requireApproved && (!doctor.isActive || doctor.approvalStatus !== "APPROVED")) {
    throw httpError(404, "Active approved doctor not found");
  }

  return doctor;
};
const minutes = (time) => {
  const [hour, minute] = time.split(":").map(Number);
  return hour * 60 + minute;
};
const dateKey = (date) => new Date(date).toISOString().slice(0, 10);
export const createSchedule = async (req, res, next) => {
  try {
    const doctor = await checkDoctor(req);
    if (!Array.isArray(req.body.weekly) || !req.body.weekly.length) {
      throw httpError(400, "At least one weekly working period is required");
    }
    for (const item of req.body.weekly) {
      if (minutes(item.start) >= minutes(item.end) || !Number.isInteger(item.slotDuration)) {
        throw httpError(400, "Invalid working hours or slot duration");
      }
    }
    const schedule = await DoctorSchedule.create({
      ...req.body,
      hospitalId: doctor.hospitalId,
      doctorId: doctor._id,
    });
    await writeAuditLog(req, {
      hospitalId: doctor.hospitalId,
      action: "DOCTOR_SCHEDULE_CREATED",
      resource: "DoctorSchedule",
      resourceId: schedule._id,
    });
    res.status(201).json({ success: true, data: { schedule } });
  } catch (error) {
    next(error);
  }
};
export const listSchedules = async (req, res, next) => {
  try {
    await checkDoctor(req);
    const schedules = await DoctorSchedule.find(scope(req, { doctorId: req.params.doctorId }));
    res.json({ success: true, data: { schedules } });
  } catch (error) {
    next(error);
  }
};
export const updateSchedule = async (req, res, next) => {
  try {
    await checkDoctor(req);
    const schedule = await DoctorSchedule.findOneAndUpdate(
      scope(req, { _id: req.params.scheduleId, doctorId: req.params.doctorId }),
      req.body,
      { new: true, runValidators: true }
    );
    if (!schedule) {
      throw httpError(404, "Schedule not found");
    }
    await writeAuditLog(req, {
      hospitalId: schedule.hospitalId,
      action: "DOCTOR_SCHEDULE_UPDATED",
      resource: "DoctorSchedule",
      resourceId: schedule._id,
    });
    res.json({ success: true, data: { schedule } });
  } catch (error) {
    next(error);
  }
};
export const deleteSchedule = async (req, res, next) => {
  try {
    await checkDoctor(req);
    const schedule = await DoctorSchedule.findOneAndUpdate(
      scope(req, { _id: req.params.scheduleId, doctorId: req.params.doctorId }),
      { isActive: false },
      { new: true }
    );
    if (!schedule) {
      throw httpError(404, "Schedule not found");
    }
    await writeAuditLog(req, {
      hospitalId: schedule.hospitalId,
      action: "DOCTOR_SCHEDULE_DEACTIVATED",
      resource: "DoctorSchedule",
      resourceId: schedule._id,
    });
    res.json({ success: true, data: { schedule } });
  } catch (error) {
    next(error);
  }
};
export const availability = async (req, res, next) => {
  try {
    const doctor = await checkDoctor(req, { requireApproved: true });
    if (!req.query.date) {
      throw httpError(400, "A valid date is required");
    }
    const date = new Date(req.query.date);
    if (Number.isNaN(date.getTime()) || !/^\d{4}-\d{2}-\d{2}/.test(String(req.query.date))) {
      throw httpError(400, "A valid date is required");
    }
    const schedule = await DoctorSchedule.findOne(
      scope(req, { doctorId: doctor._id, isActive: true })
    );
    if (!schedule) {
      return res.json({ success: true, data: { slots: [] } });
    }
    const exception = schedule.exceptions.find((item) => dateKey(item.date) === dateKey(date));
    if (exception?.type === "LEAVE" || exception?.type === "HOLIDAY") {
      return res.json({ success: true, data: { slots: [] } });
    }
    const rule = schedule.weekly.find((item) => item.day === date.getUTCDay());
    if (!rule) {
      return res.json({ success: true, data: { slots: [] } });
    }
    const from = exception?.start || rule.start;
    const until = exception?.end || rule.end;
    const day = dateKey(date);
    const booked = await Appointment.find(
      scope(req, {
        doctorId: doctor._id,
        startAt: { $gte: new Date(`${day}T00:00:00.000Z`), $lt: new Date(`${day}T23:59:59.999Z`) },
        status: { $ne: "CANCELLED" },
      })
    );
    const slots = [];
    for (
      let point = minutes(from);
      point + rule.slotDuration <= minutes(until);
      point += rule.slotDuration
    ) {
      const time = `${String(Math.floor(point / 60)).padStart(2, "0")}:${String(point % 60).padStart(2, "0")}`;
      const startAt = new Date(`${day}T${time}:00.000Z`);
      const inBreak = rule.breaks.some(
        (item) => point >= minutes(item.start) && point < minutes(item.end)
      );
      if (!inBreak && !booked.some((item) => item.startAt.getTime() === startAt.getTime())) {
        slots.push({ startAt, endAt: new Date(startAt.getTime() + rule.slotDuration * 60000) });
      }
    }
    res.json({ success: true, data: { slots } });
  } catch (error) {
    next(error);
  }
};
