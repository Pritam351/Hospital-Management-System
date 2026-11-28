import mongoose from "mongoose";
import DoctorSchedule from "./doctorScheduleModel.js";
import DoctorProfile from "../doctors/doctorProfileModel.js";
import Appointment from "../appointments/appointmentModel.js";
import { buildTenantFilter } from "../../middleware/tenantScope.js";
import { httpError } from "../../utils/httpError.js";
import { writeAuditLog } from "../../utils/audit.js";
import {
  timeToMinutes,
  minutesToTime,
  localTimeToUtcDate,
  localDateKey,
  getDayOfWeekFromDateStr,
} from "../../utils/timezone.js";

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

/**
 * Validates weekly schedule rules:
 * - Start must be before end
 * - Slot duration must be positive integer (5 to 240 mins)
 * - Breaks must fall within start and end, and break start < break end
 * - No duplicate weekdays
 */
export const validateWeeklyRules = (weekly) => {
  if (!Array.isArray(weekly) || !weekly.length) {
    throw httpError(400, "At least one weekly working period is required");
  }

  const seenDays = new Set();

  for (const item of weekly) {
    if (typeof item.day !== "number" || item.day < 0 || item.day > 6) {
      throw httpError(400, "Invalid day of week");
    }
    if (seenDays.has(item.day)) {
      throw httpError(400, `Duplicate weekday entry for day ${item.day}`);
    }
    seenDays.add(item.day);

    const startMin = timeToMinutes(item.start);
    const endMin = timeToMinutes(item.end);

    if (startMin >= endMin) {
      throw httpError(400, "Start time must be earlier than end time");
    }

    if (!Number.isInteger(item.slotDuration) || item.slotDuration < 5 || item.slotDuration > 240) {
      throw httpError(400, "Slot duration must be between 5 and 240 minutes");
    }

    if (item.breaks && Array.isArray(item.breaks)) {
      for (const b of item.breaks) {
        const bStart = timeToMinutes(b.start);
        const bEnd = timeToMinutes(b.end);
        if (bStart >= bEnd) {
          throw httpError(400, "Break start time must be earlier than break end time");
        }
        if (bStart < startMin || bEnd > endMin) {
          throw httpError(400, "Breaks must fall within working hours");
        }
      }
    }
  }
};

/**
 * Creates a schedule or replaces the active schedule if one already exists.
 * Preserves doctor and hospital ownership. Prevents duplicate active schedules.
 */
export const createSchedule = async (req, res, next) => {
  try {
    const doctor = await checkDoctor(req);
    validateWeeklyRules(req.body.weekly);

    // If replace is requested or an active schedule already exists, deactivate existing ones
    // to prevent multiple conflicting active schedules for the same doctor.
    await DoctorSchedule.updateMany(scope(req, { doctorId: doctor._id, isActive: true }), {
      isActive: false,
    });

    const schedule = await DoctorSchedule.create({
      weekly: req.body.weekly,
      exceptions: req.body.exceptions || [],
      isActive: true,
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

/**
 * Updates an existing schedule in-place.
 * Preserves existing schedule ID and ownership.
 */
export const updateSchedule = async (req, res, next) => {
  try {
    const doctor = await checkDoctor(req);

    if (req.body.weekly) {
      validateWeeklyRules(req.body.weekly);
    }

    // Disallow overriding hospitalId or doctorId
    const updatePayload = { ...req.body };
    delete updatePayload.hospitalId;
    delete updatePayload.doctorId;

    // If activating this schedule, deactivate any other active schedules for the doctor
    if (updatePayload.isActive === true) {
      await DoctorSchedule.updateMany(
        scope(req, {
          doctorId: doctor._id,
          _id: { $ne: req.params.scheduleId },
          isActive: true,
        }),
        { isActive: false }
      );
    }

    const schedule = await DoctorSchedule.findOneAndUpdate(
      scope(req, { _id: req.params.scheduleId, doctorId: req.params.doctorId }),
      updatePayload,
      { returnDocument: "after", runValidators: true }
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
      { returnDocument: "after" }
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

/**
 * Calculates available appointment slots for a doctor on a specific calendar date.
 * - Respects hospital local timezone (Asia/Kolkata, UTC+05:30)
 * - Returns startAt and endAt as UTC Date objects representing exact wall-clock times
 * - Excludes breaks and booked appointments
 */
export const availability = async (req, res, next) => {
  try {
    const doctor = await checkDoctor(req, { requireApproved: true });
    const dateQuery = String(req.query.date || "").trim();

    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateQuery)) {
      throw httpError(400, "A valid date is required");
    }

    const dayOfWeek = getDayOfWeekFromDateStr(dateQuery);

    const schedule = await DoctorSchedule.findOne(
      scope(req, { doctorId: doctor._id, isActive: true })
    );

    if (!schedule) {
      return res.json({ success: true, data: { slots: [] } });
    }

    // Check exceptions / leaves / holidays for this date in local calendar
    const exception = schedule.exceptions.find((item) => {
      return localDateKey(item.date) === dateQuery;
    });

    if (exception?.type === "LEAVE" || exception?.type === "HOLIDAY") {
      return res.json({ success: true, data: { slots: [] } });
    }

    const rule = schedule.weekly.find((item) => item.day === dayOfWeek);
    if (!rule) {
      return res.json({ success: true, data: { slots: [] } });
    }

    const from = exception?.start || rule.start;
    const until = exception?.end || rule.end;

    // Search existing bookings on this local calendar date (covering the whole 24h local window in UTC)
    const windowStart = localTimeToUtcDate(dateQuery, "00:00");
    const windowEnd = localTimeToUtcDate(dateQuery, "23:59");

    const booked = await Appointment.find(
      scope(req, {
        doctorId: doctor._id,
        startAt: { $gte: windowStart, $lte: new Date(windowEnd.getTime() + 60000) },
        status: { $ne: "CANCELLED" },
      })
    );

    const slots = [];
    const fromMin = timeToMinutes(from);
    const untilMin = timeToMinutes(until);
    const duration = rule.slotDuration;

    for (let point = fromMin; point + duration <= untilMin; point += duration) {
      const timeStr = minutesToTime(point);
      // Construct UTC Date instant for this local wall-clock time
      const startAt = localTimeToUtcDate(dateQuery, timeStr);
      const endAt = new Date(startAt.getTime() + duration * 60000);

      const inBreak = (rule.breaks || []).some((item) => {
        const bStart = timeToMinutes(item.start);
        const bEnd = timeToMinutes(item.end);
        return point >= bStart && point < bEnd;
      });

      const isBooked = booked.some((item) => item.startAt.getTime() === startAt.getTime());

      if (!inBreak && !isBooked) {
        slots.push({ startAt, endAt });
      }
    }

    res.json({ success: true, data: { slots } });
  } catch (error) {
    next(error);
  }
};
