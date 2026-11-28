import mongoose from "mongoose";
import Hospital from "../hospitals/hospitalModel.js";
import Department from "../departments/departmentModel.js";
import DoctorProfile from "../doctors/doctorProfileModel.js";
import DoctorSchedule from "../schedules/doctorScheduleModel.js";
import Appointment from "../appointments/appointmentModel.js";
import Patient from "../patients/patientModel.js";
import PatientCounter from "../patients/patientCounterModel.js";
import { httpError } from "../../utils/httpError.js";
import {
  timeToMinutes,
  minutesToTime,
  localTimeToUtcDate,
  localDateKey,
  getDayOfWeekFromDateStr,
} from "../../utils/timezone.js";

const validId = (id) => mongoose.Types.ObjectId.isValid(id);
const publicHospital = (hospital) => ({
  id: hospital._id,
  name: hospital.name,
  city: hospital.address?.city || "",
  phone: hospital.phone,
  address: hospital.address,
});
const publicDoctor = (doctor) => ({
  id: doctor._id,
  name: doctor.userId?.name || "Doctor",
  specialisation: doctor.specialisation,
  bio: doctor.bio,
  consultationFee: doctor.consultationFee,
  hospital: doctor.hospitalId ? { id: doctor.hospitalId._id, name: doctor.hospitalId.name } : null,
  departments: (doctor.departmentIds || []).map((department) => ({
    id: department._id,
    name: department.name,
  })),
});
const doctorFilter = { isActive: true, approvalStatus: "APPROVED" };

export const listHospitals = async (req, res, next) => {
  try {
    const page = Math.max(Number(req.query.page) || 1, 1);
    const limit = Math.min(Math.max(Number(req.query.limit) || 20, 1), 50);
    const filter = { status: "VERIFIED", isActive: true };
    if (req.query.search?.trim()) {
      filter.name = new RegExp(req.query.search.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
    }
    const [items, total] = await Promise.all([
      Hospital.find(filter)
        .select("name phone address")
        .sort({ name: 1 })
        .skip((page - 1) * limit)
        .limit(limit),
      Hospital.countDocuments(filter),
    ]);
    res.json({
      success: true,
      data: {
        hospitals: items.map(publicHospital),
        pagination: { page, limit, total, pages: Math.ceil(total / limit) },
      },
    });
  } catch (error) {
    next(error);
  }
};
export const getHospital = async (req, res, next) => {
  try {
    if (!validId(req.params.id)) {
      throw httpError(404, "Hospital not found");
    }
    const hospital = await Hospital.findOne({
      _id: req.params.id,
      status: "VERIFIED",
      isActive: true,
    }).select("name phone address");
    if (!hospital) {
      throw httpError(404, "Hospital not found");
    }
    const [departments, doctors] = await Promise.all([
      Department.find({ hospitalId: hospital._id, isActive: true }).select("name code description"),
      DoctorProfile.find({ ...doctorFilter, hospitalId: hospital._id })
        .populate("userId", "name")
        .populate("departmentIds", "name")
        .limit(50),
    ]);
    res.json({
      success: true,
      data: {
        hospital: publicHospital(hospital),
        departments: departments.map((department) => ({
          id: department._id,
          name: department.name,
          code: department.code,
          description: department.description,
        })),
        doctors: doctors.map((doctor) => publicDoctor(doctor)),
      },
    });
  } catch (error) {
    next(error);
  }
};
export const listDepartments = async (req, res, next) => {
  try {
    const filter = { isActive: true };
    if (req.query.hospitalId) {
      if (!validId(req.query.hospitalId)) {
        throw httpError(400, "Invalid hospital ID");
      }
      const hospital = await Hospital.exists({
        _id: req.query.hospitalId,
        status: "VERIFIED",
        isActive: true,
      });
      if (!hospital) {
        throw httpError(404, "Hospital not found");
      }
      filter.hospitalId = req.query.hospitalId;
    } else {
      const hospitals = await Hospital.find({ status: "VERIFIED", isActive: true }).select("_id");
      filter.hospitalId = { $in: hospitals.map((hospital) => hospital._id) };
    }
    const departments = await Department.find(filter)
      .populate("hospitalId", "name")
      .sort({ name: 1 });
    res.json({
      success: true,
      data: {
        departments: departments.map((department) => ({
          id: department._id,
          name: department.name,
          code: department.code,
          description: department.description,
          hospital: { id: department.hospitalId._id, name: department.hospitalId.name },
        })),
      },
    });
  } catch (error) {
    next(error);
  }
};
export const listDoctors = async (req, res, next) => {
  try {
    const filter = { ...doctorFilter };
    if (req.query.hospitalId) {
      if (!validId(req.query.hospitalId)) {
        throw httpError(400, "Invalid hospital ID");
      }
      filter.hospitalId = req.query.hospitalId;
    }
    if (req.query.departmentId) {
      if (!validId(req.query.departmentId)) {
        throw httpError(400, "Invalid department ID");
      }
      filter.departmentIds = req.query.departmentId;
    }
    if (req.query.search?.trim()) {
      filter.$or = [{ specialisation: new RegExp(req.query.search.trim(), "i") }];
    }
    const doctors = await DoctorProfile.find(filter)
      .populate({
        path: "hospitalId",
        match: { status: "VERIFIED", isActive: true },
        select: "name",
      })
      .populate("departmentIds", "name")
      .populate("userId", "name");
    res.json({
      success: true,
      data: { doctors: doctors.filter((doctor) => doctor.hospitalId).map(publicDoctor) },
    });
  } catch (error) {
    next(error);
  }
};
export const getDoctor = async (req, res, next) => {
  try {
    if (!validId(req.params.id)) {
      throw httpError(404, "Doctor not found");
    }
    const doctor = await DoctorProfile.findOne({ ...doctorFilter, _id: req.params.id })
      .populate({
        path: "hospitalId",
        match: { status: "VERIFIED", isActive: true },
        select: "name",
      })
      .populate("departmentIds", "name")
      .populate("userId", "name");
    if (!doctor?.hospitalId) {
      throw httpError(404, "Doctor not found");
    }
    res.json({ success: true, data: { doctor: publicDoctor(doctor) } });
  } catch (error) {
    next(error);
  }
};
const getPublicDoctor = async (id) => {
  if (!validId(id)) {
    throw httpError(404, "Doctor not found");
  }
  const doctor = await DoctorProfile.findOne({ ...doctorFilter, _id: id }).populate({
    path: "hospitalId",
    match: { status: "VERIFIED", isActive: true },
    select: "name",
  });
  if (!doctor?.hospitalId) {
    throw httpError(404, "Doctor not found");
  }
  return doctor;
};
export const availabilityFor = async (doctor, date) => {
  const dateStr = typeof date === "string" ? date.slice(0, 10) : localDateKey(date);
  const dayOfWeek = getDayOfWeekFromDateStr(dateStr);

  const schedule = await DoctorSchedule.findOne({
    hospitalId: doctor.hospitalId._id || doctor.hospitalId,
    doctorId: doctor._id,
    isActive: true,
  });
  if (!schedule) {
    return [];
  }
  const exception = schedule.exceptions.find((item) => localDateKey(item.date) === dateStr);
  if (exception?.type === "LEAVE" || exception?.type === "HOLIDAY") {
    return [];
  }
  const rule = schedule.weekly.find((item) => item.day === dayOfWeek);
  if (!rule) {
    return [];
  }
  const start = exception?.start || rule.start;
  const end = exception?.end || rule.end;

  const windowStart = localTimeToUtcDate(dateStr, "00:00");
  const windowEnd = localTimeToUtcDate(dateStr, "23:59");

  const booked = await Appointment.find({
    hospitalId: doctor.hospitalId._id || doctor.hospitalId,
    doctorId: doctor._id,
    status: { $ne: "CANCELLED" },
    startAt: { $gte: windowStart, $lte: new Date(windowEnd.getTime() + 60000) },
  }).select("startAt");

  const slots = [];
  const fromMin = timeToMinutes(start);
  const untilMin = timeToMinutes(end);
  const duration = rule.slotDuration;

  for (let point = fromMin; point + duration <= untilMin; point += duration) {
    const timeStr = minutesToTime(point);
    const startAt = localTimeToUtcDate(dateStr, timeStr);
    const inBreak = rule.breaks.some(
      (item) => point >= timeToMinutes(item.start) && point < timeToMinutes(item.end)
    );
    if (!inBreak && !booked.some((item) => item.startAt.getTime() === startAt.getTime())) {
      slots.push({ startAt, endAt: new Date(startAt.getTime() + duration * 60000) });
    }
  }
  return slots;
};
export const availability = async (req, res, next) => {
  try {
    const date = new Date(req.query.date);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(req.query.date || "") || Number.isNaN(date.getTime())) {
      throw httpError(400, "A valid date is required");
    }
    const doctor = await getPublicDoctor(req.params.id);
    res.json({ success: true, data: { slots: await availabilityFor(doctor, date) } });
  } catch (error) {
    next(error);
  }
};
const nextMrn = async (hospitalId) => {
  const counter = await PatientCounter.findOneAndUpdate(
    { hospitalId },
    { $inc: { sequence: 1 } },
    { returnDocument: "after", upsert: true, setDefaultsOnInsert: true }
  );
  return `MRN-${String(counter.sequence).padStart(7, "0")}`;
};
export const bookAppointment = async (req, res, next) => {
  try {
    const {
      hospitalId,
      doctorId,
      startAt: rawStart,
      firstName,
      lastName = "",
      phone,
      email,
      reason = "",
    } = req.body;
    if (
      !validId(hospitalId) ||
      !validId(doctorId) ||
      typeof firstName !== "string" ||
      !firstName.trim() ||
      typeof phone !== "string" ||
      !phone.trim() ||
      typeof reason !== "string"
    ) {
      throw httpError(400, "Valid hospital, doctor, name, phone and visit reason are required");
    }
    const doctor = await getPublicDoctor(doctorId);
    if (String(doctor.hospitalId._id) !== hospitalId) {
      throw httpError(400, "Doctor is not available at the selected hospital");
    }
    const startAt = new Date(rawStart);
    if (Number.isNaN(startAt.getTime()) || startAt <= new Date()) {
      throw httpError(400, "A future appointment time is required");
    }
    const slots = await availabilityFor(doctor, startAt);
    const slot = slots.find((item) => item.startAt.getTime() === startAt.getTime());
    if (!slot) {
      throw httpError(409, "The selected time is no longer available");
    }
    let patient = await Patient.findOne({
      hospitalId: doctor.hospitalId._id,
      phone: phone.trim(),
      firstName: new RegExp(`^${firstName.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, "i"),
      isActive: true,
    });
    if (!patient) {
      patient = await Patient.create({
        hospitalId: doctor.hospitalId._id,
        mrn: await nextMrn(doctor.hospitalId._id),
        firstName: firstName.trim(),
        lastName: typeof lastName === "string" ? lastName.trim() : "",
        phone: phone.trim(),
        email: typeof email === "string" && email.trim() ? email.trim().toLowerCase() : null,
      });
    }
    const appointment = await Appointment.create({
      hospitalId: doctor.hospitalId._id,
      doctorId: doctor._id,
      patientId: patient._id,
      startAt: slot.startAt,
      endAt: slot.endAt,
      reason: reason.trim(),
      status: "PENDING",
    });
    res.status(201).json({
      success: true,
      data: {
        appointment: {
          id: appointment._id,
          reference: `APT-${String(appointment._id).slice(-8).toUpperCase()}`,
          status: appointment.status,
          startAt: appointment.startAt,
          doctor: { id: doctor._id, name: doctor.userId?.name || "Doctor" },
          hospital: { id: doctor.hospitalId._id, name: doctor.hospitalId.name },
        },
      },
    });
  } catch (error) {
    next(error);
  }
};
export const contact = (req, _res, next) => {
  const { name, email, message } = req.body;
  if (
    typeof name !== "string" ||
    !name.trim() ||
    name.trim().length > 100 ||
    typeof email !== "string" ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) ||
    typeof message !== "string" ||
    message.trim().length < 10 ||
    message.trim().length > 2000
  ) {
    return next(httpError(400, "Valid name, email and a 10-2000 character message are required"));
  }
  return next(httpError(501, "Public contact submission is not configured"));
};
