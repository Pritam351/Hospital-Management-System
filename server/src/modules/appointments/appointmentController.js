import mongoose from "mongoose";
import Appointment from "./appointmentModel.js";
import DoctorProfile from "../doctors/doctorProfileModel.js";
import Patient from "../patients/patientModel.js";
import DoctorSchedule from "../schedules/doctorScheduleModel.js";
import { buildTenantFilter } from "../../middleware/tenantScope.js";
import { httpError } from "../../utils/httpError.js";
import { writeAuditLog } from "../../utils/audit.js";
import {
  timeToMinutes,
  localDateKey,
  utcDateToLocalTime,
  localTimeToUtcDate,
} from "../../utils/timezone.js";
const scope = (req, filter = {}) => buildTenantFilter(req.user, filter);
const clinical = ["CHECKED_IN", "IN_PROGRESS", "COMPLETED", "NO_SHOW"];
const transitions = {
  PENDING: ["CONFIRMED", "CANCELLED"],
  CONFIRMED: ["CHECKED_IN", "CANCELLED", "NO_SHOW"],
  CHECKED_IN: ["IN_PROGRESS", "CANCELLED"],
  IN_PROGRESS: ["COMPLETED"],
  COMPLETED: [],
  CANCELLED: [],
  NO_SHOW: [],
};
const findEntities = async (req, patientId, doctorId) => {
  if (!patientId || !mongoose.Types.ObjectId.isValid(patientId)) {
    throw httpError(400, "Invalid patient ID");
  }
  if (!doctorId || !mongoose.Types.ObjectId.isValid(doctorId)) {
    throw httpError(400, "Invalid doctor ID");
  }

  const [patient, doctor] = await Promise.all([
    Patient.findById(patientId),
    DoctorProfile.findById(doctorId),
  ]);

  if (!patient) {
    throw httpError(404, "Patient not found");
  }
  if (
    req.user.role !== "SUPER_ADMIN" &&
    String(patient.hospitalId) !== String(req.user.hospitalId)
  ) {
    throw httpError(403, "Access restricted to assigned hospital");
  }

  if (!doctor) {
    throw httpError(404, "Active approved doctor not found");
  }
  if (
    req.user.role !== "SUPER_ADMIN" &&
    String(doctor.hospitalId) !== String(req.user.hospitalId)
  ) {
    throw httpError(403, "Access restricted to assigned hospital");
  }
  if (!doctor.isActive || doctor.approvalStatus !== "APPROVED") {
    throw httpError(404, "Active approved doctor not found");
  }

  return { patient, doctor };
};
const conflict = async (filter, startAt, endAt) =>
  Appointment.exists({
    ...filter,
    status: { $ne: "CANCELLED" },
    startAt: { $lt: endAt },
    endAt: { $gt: startAt },
  });
const checkSlot = async (req, doctor, patient, startAt) => {
  if (startAt <= new Date()) {
    throw httpError(400, "Appointments cannot be booked in the past");
  }
  const schedule = await DoctorSchedule.findOne(
    scope(req, { doctorId: doctor._id, isActive: true })
  );
  if (!schedule) {
    throw httpError(409, "Doctor has no active schedule");
  }

  // Convert UTC startAt to local wall-clock values in the hospital timezone
  const { dateStr, dayOfWeek, minutes: point } = utcDateToLocalTime(startAt);

  // Check if doctor has an exception / leave / holiday on this local calendar date
  const exception = schedule.exceptions.find((item) => localDateKey(item.date) === dateStr);
  if (exception?.type === "LEAVE" || exception?.type === "HOLIDAY") {
    throw httpError(409, "Doctor is on leave or unavailable on this date");
  }

  const rule = schedule.weekly.find((item) => item.day === dayOfWeek);
  if (!rule) {
    throw httpError(409, "Doctor is not scheduled on this day");
  }

  const from = exception?.start || rule.start;
  const until = exception?.end || rule.end;
  const fromMin = timeToMinutes(from);
  const untilMin = timeToMinutes(until);

  if (
    point < fromMin ||
    point + rule.slotDuration > untilMin ||
    (point - fromMin) % rule.slotDuration !== 0 ||
    rule.breaks.some(
      (item) => point >= timeToMinutes(item.start) && point < timeToMinutes(item.end)
    )
  ) {
    throw httpError(409, "Requested time is not an available slot");
  }
  const endAt = new Date(startAt.getTime() + rule.slotDuration * 60000);
  if (await conflict({ doctorId: doctor._id }, startAt, endAt)) {
    throw httpError(409, "Doctor is already booked");
  }
  if (await conflict({ patientId: patient._id }, startAt, endAt)) {
    throw httpError(409, "Patient already has an overlapping appointment");
  }
  return endAt;
};
export const createAppointment = async (req, res, next) => {
  try {
    const { patient, doctor } = await findEntities(req, req.body.patientId, req.body.doctorId);
    if (req.user.role === "PATIENT" && String(patient.userId) !== req.user.id) {
      throw httpError(403, "Patients can book only for themselves");
    }
    const startAt = new Date(req.body.startAt);
    if (Number.isNaN(startAt.getTime())) {
      throw httpError(400, "Valid appointment start time is required");
    }
    const endAt = await checkSlot(req, doctor, patient, startAt);
    const appointment = await Appointment.create({
      hospitalId: doctor.hospitalId,
      doctorId: doctor._id,
      patientId: patient._id,
      startAt,
      endAt,
      reason: req.body.reason || "",
      createdBy: req.user._id,
    });
    await writeAuditLog(req, {
      hospitalId: appointment.hospitalId,
      action: "APPOINTMENT_CREATED",
      resource: "Appointment",
      resourceId: appointment._id,
    });
    res.status(201).json({ success: true, data: { appointment } });
  } catch (error) {
    next(error);
  }
};
export const listAppointments = async (req, res, next) => {
  try {
    const filter = scope(req, {});
    if (req.user.role === "DOCTOR") {
      const doctor = await DoctorProfile.findOne({
        userId: req.user._id,
        hospitalId: req.user.hospitalId,
      });
      filter.doctorId = doctor?._id || null;
    }
    if (req.user.role === "PATIENT") {
      const patient = await Patient.findOne({
        userId: req.user._id,
        hospitalId: req.user.hospitalId,
      });
      filter.patientId = patient?._id || null;
    }
    if (req.query.status) {
      filter.status = req.query.status;
    }
    if (req.query.doctorId && req.user.role !== "DOCTOR") {
      filter.doctorId = req.query.doctorId;
    }
    if (req.query.date) {
      const day = req.query.date.slice(0, 10);
      const windowStart = localTimeToUtcDate(day, "00:00");
      const windowEnd = localTimeToUtcDate(day, "23:59");
      filter.startAt = {
        $gte: windowStart,
        $lte: new Date(windowEnd.getTime() + 60000),
      };
    }
    const appointments = await Appointment.find(filter)
      .populate({
        path: "doctorId",
        select: "specialisation registrationNumber userId",
        populate: { path: "userId", select: "name email phone" },
      })
      .populate("patientId", "firstName lastName mrn phone")
      .sort({ startAt: 1 });

    // For completed appointments missing completedAt, safely backfill from updatedAt or startAt
    const uncompletedAt = appointments.filter((a) => a.status === "COMPLETED" && !a.completedAt);
    if (uncompletedAt.length > 0) {
      for (const appt of uncompletedAt) {
        appt.completedAt = appt.updatedAt || appt.startAt;
        await Appointment.updateOne({ _id: appt._id }, { completedAt: appt.completedAt }).catch(
          () => {}
        );
      }
    }

    res.json({ success: true, data: { appointments } });
  } catch (error) {
    next(error);
  }
};
export const getAppointment = async (req, res, next) => {
  try {
    const appointment = await Appointment.findOne(scope(req, { _id: req.params.id }))
      .populate({
        path: "doctorId",
        select: "specialisation registrationNumber userId consultationFee",
        populate: { path: "userId", select: "name email phone" },
      })
      .populate(
        "patientId",
        "firstName lastName mrn phone dateOfBirth gender bloodGroup address emergencyContact"
      );
    if (!appointment) {
      throw httpError(404, "Appointment not found");
    }
    if (req.user.role === "PATIENT") {
      const patient = await Patient.findOne({
        userId: req.user._id,
        hospitalId: req.user.hospitalId,
      });
      if (String(appointment.patientId?._id || appointment.patientId) !== String(patient?._id)) {
        throw httpError(403, "Appointment access denied");
      }
    }
    res.json({ success: true, data: { appointment } });
  } catch (error) {
    next(error);
  }
};
export const reschedule = async (req, res, next) => {
  try {
    const appointment = await Appointment.findOne(scope(req, { _id: req.params.id }));
    if (!appointment) {
      throw httpError(404, "Appointment not found");
    }
    if (req.user.role === "PATIENT") {
      const ownPatient = await Patient.findOne({
        userId: req.user._id,
        hospitalId: req.user.hospitalId,
      });
      if (String(appointment.patientId) !== String(ownPatient?._id)) {
        throw httpError(403, "Appointment access denied");
      }
    }
    if (!["PENDING", "CONFIRMED"].includes(appointment.status)) {
      throw httpError(409, "Appointment cannot be rescheduled");
    }
    const { patient, doctor } = await findEntities(
      req,
      appointment.patientId,
      appointment.doctorId
    );
    const startAt = new Date(req.body.startAt);
    if (Number.isNaN(startAt.getTime())) {
      throw httpError(400, "Valid appointment start time is required");
    }
    const endAt = await checkSlot(req, doctor, patient, startAt);
    appointment.startAt = startAt;
    appointment.endAt = endAt;
    await appointment.save();
    await writeAuditLog(req, {
      hospitalId: appointment.hospitalId,
      action: "APPOINTMENT_RESCHEDULED",
      resource: "Appointment",
      resourceId: appointment._id,
    });
    res.json({ success: true, data: { appointment } });
  } catch (error) {
    next(error);
  }
};
export const changeStatus = async (req, res, next) => {
  try {
    const appointment = await Appointment.findOne(scope(req, { _id: req.params.id }));
    if (!appointment) {
      throw httpError(404, "Appointment not found");
    }
    const nextStatus = req.body.status;
    if (!transitions[appointment.status]?.includes(nextStatus)) {
      throw httpError(409, "Invalid appointment status transition");
    }
    if (req.user.role === "DOCTOR" && !clinical.includes(nextStatus)) {
      throw httpError(403, "Doctor cannot perform this status change");
    }
    if (req.user.role === "DOCTOR") {
      const ownDoctor = await DoctorProfile.findOne({
        userId: req.user._id,
        hospitalId: req.user.hospitalId,
      });
      if (String(appointment.doctorId) !== String(ownDoctor?._id)) {
        throw httpError(403, "Appointment access denied");
      }
    }
    if (req.user.role === "PATIENT") {
      if (nextStatus !== "CANCELLED") {
        throw httpError(403, "Patients may only cancel appointments");
      }
      if (appointment.status !== "PENDING") {
        throw httpError(403, "Patients can only cancel PENDING appointments");
      }
      const ownPatient = await Patient.findOne({
        userId: req.user._id,
        hospitalId: req.user.hospitalId,
      });
      if (String(appointment.patientId) !== String(ownPatient?._id)) {
        throw httpError(403, "Appointment access denied");
      }
    }
    if (
      req.user.role === "RECEPTIONIST" &&
      !["CONFIRMED", "CHECKED_IN", "CANCELLED", "NO_SHOW"].includes(nextStatus)
    ) {
      throw httpError(403, "Receptionist cannot perform this status change");
    }
    appointment.status = nextStatus;
    if (nextStatus === "CANCELLED") {
      appointment.cancellationReason = req.body.reason || "";
      appointment.cancelledBy = req.user._id || req.user.id;
      appointment.cancelledAt = new Date();
    }
    if (nextStatus === "COMPLETED") {
      appointment.completedAt = appointment.completedAt || new Date();
    }
    await appointment.save();
    await writeAuditLog(req, {
      hospitalId: appointment.hospitalId,
      action: `APPOINTMENT_${nextStatus}`,
      resource: "Appointment",
      resourceId: appointment._id,
    });
    res.json({ success: true, data: { appointment } });
  } catch (error) {
    next(error);
  }
};
