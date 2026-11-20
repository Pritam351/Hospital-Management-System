import DoctorProfile from "./doctorProfileModel.js";
import User from "../users/userModel.js";
import Department from "../departments/departmentModel.js";
import { buildTenantFilter } from "../../middleware/tenantScope.js";
import { httpError } from "../../utils/httpError.js";
import { writeAuditLog } from "../../utils/audit.js";
const scope = (req, filter = {}) => buildTenantFilter(req.user, filter);
const checkDepartments = async (req, ids = []) => {
  if (
    !Array.isArray(ids) ||
    (await Department.countDocuments(scope(req, { _id: { $in: ids } }))) !== ids.length
  ) {
    throw httpError(400, "All departments must belong to this hospital");
  }
};
export const createDoctor = async (req, res, next) => {
  try {
    if (
      typeof req.body.registrationNumber !== "string" ||
      !req.body.registrationNumber.trim() ||
      typeof req.body.specialisation !== "string" ||
      !req.body.specialisation.trim()
    ) {
      throw httpError(400, "Registration number and specialisation are required");
    }
    const user = await User.findOne(scope(req, { _id: req.body.userId, role: "DOCTOR" }));
    if (!user) {
      throw httpError(400, "Doctor user account is required");
    }
    await checkDepartments(req, req.body.departmentIds || []);
    const doctor = await DoctorProfile.create({
      ...req.body,
      hospitalId: req.user.hospitalId,
      registrationNumber: req.body.registrationNumber.toUpperCase(),
    });
    await writeAuditLog(req, {
      hospitalId: doctor.hospitalId,
      action: "DOCTOR_CREATED",
      resource: "DoctorProfile",
      resourceId: doctor._id,
    });
    res.status(201).json({ success: true, data: { doctor } });
  } catch (error) {
    next(error);
  }
};
export const listDoctors = async (req, res, next) => {
  try {
    const filter = scope(req, {});
    if (req.query.specialisation) {
      filter.specialisation = new RegExp(req.query.specialisation, "i");
    }
    if (req.query.approvalStatus) {
      filter.approvalStatus = req.query.approvalStatus;
    }
    if (req.query.isActive !== undefined) {
      filter.isActive = req.query.isActive === "true";
    }
    const doctors = await DoctorProfile.find(filter)
      .populate("userId", "name email phone role isActive")
      .populate("departmentIds", "name code isActive");
    res.json({ success: true, data: { doctors } });
  } catch (error) {
    next(error);
  }
};
export const getDoctor = async (req, res, next) => {
  try {
    const doctor = await DoctorProfile.findOne(scope(req, { _id: req.params.id }))
      .populate("userId", "name email phone")
      .populate("departmentIds", "name code");
    if (!doctor) {
      throw httpError(404, "Doctor profile not found");
    }
    res.json({ success: true, data: { doctor } });
  } catch (error) {
    next(error);
  }
};
export const updateDoctor = async (req, res, next) => {
  try {
    const allowed = [
      "departmentIds",
      "registrationNumber",
      "specialisation",
      "qualifications",
      "experienceYears",
      "consultationFee",
      "bio",
    ];
    if (Object.keys(req.body).some((key) => !allowed.includes(key))) {
      throw httpError(400, "Invalid doctor fields");
    }
    if (req.body.departmentIds) {
      await checkDepartments(req, req.body.departmentIds);
    }
    const doctor = await DoctorProfile.findOneAndUpdate(
      scope(req, { _id: req.params.id }),
      req.body,
      { new: true, runValidators: true }
    );
    if (!doctor) {
      throw httpError(404, "Doctor profile not found");
    }
    await writeAuditLog(req, {
      hospitalId: doctor.hospitalId,
      action: "DOCTOR_UPDATED",
      resource: "DoctorProfile",
      resourceId: doctor._id,
    });
    res.json({ success: true, data: { doctor } });
  } catch (error) {
    next(error);
  }
};
export const setDoctorStatus = async (req, res, next) => {
  try {
    const update = {};
    if (typeof req.body.isActive === "boolean") {
      update.isActive = req.body.isActive;
    }
    if (["PENDING", "APPROVED", "REJECTED"].includes(req.body.approvalStatus)) {
      update.approvalStatus = req.body.approvalStatus;
    }
    if (!Object.keys(update).length) {
      throw httpError(400, "Provide isActive or valid approvalStatus");
    }
    const doctor = await DoctorProfile.findOneAndUpdate(
      scope(req, { _id: req.params.id }),
      update,
      { new: true }
    );
    if (!doctor) {
      throw httpError(404, "Doctor profile not found");
    }
    await writeAuditLog(req, {
      hospitalId: doctor.hospitalId,
      action: "DOCTOR_STATUS_CHANGED",
      resource: "DoctorProfile",
      resourceId: doctor._id,
      metadata: update,
    });
    res.json({ success: true, data: { doctor } });
  } catch (error) {
    next(error);
  }
};
