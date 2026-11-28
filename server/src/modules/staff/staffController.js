import StaffProfile from "./staffProfileModel.js";
import User from "../users/userModel.js";
import Department from "../departments/departmentModel.js";
import { buildTenantFilter } from "../../middleware/tenantScope.js";
import { httpError } from "../../utils/httpError.js";
import { writeAuditLog } from "../../utils/audit.js";
const scope = (req, filter = {}) => buildTenantFilter(req.user, filter);
export const createStaff = async (req, res, next) => {
  try {
    if (
      typeof req.body.employeeId !== "string" ||
      !req.body.employeeId.trim() ||
      typeof req.body.designation !== "string" ||
      !req.body.designation.trim()
    ) {
      throw httpError(400, "Employee ID and designation are required");
    }
    const user = await User.findOne(scope(req, { _id: req.body.userId }));
    if (!user || ["PATIENT", "HOSPITAL_ADMIN", "SUPER_ADMIN", "DOCTOR"].includes(user.role)) {
      throw httpError(400, "An eligible hospital staff user is required");
    }
    if (
      req.body.departmentId &&
      !(await Department.exists(scope(req, { _id: req.body.departmentId, isActive: true })))
    ) {
      throw httpError(400, "Department not found in this hospital");
    }
    const staff = await StaffProfile.create({
      ...req.body,
      hospitalId: req.user.hospitalId,
      employeeId: req.body.employeeId.toUpperCase(),
    });
    await writeAuditLog(req, {
      hospitalId: staff.hospitalId,
      action: "STAFF_CREATED",
      resource: "StaffProfile",
      resourceId: staff._id,
    });
    res.status(201).json({ success: true, data: { staff } });
  } catch (error) {
    next(error);
  }
};
export const listStaff = async (req, res, next) => {
  try {
    const filter = scope(req, {});
    if (req.query.departmentId) {
      filter.departmentId = req.query.departmentId;
    }
    if (req.query.isActive !== undefined) {
      filter.isActive = req.query.isActive === "true";
    }
    const staff = await StaffProfile.find(filter)
      .populate("userId", "name email phone role isActive")
      .populate("departmentId", "name code isActive");
    res.json({ success: true, data: { staff } });
  } catch (error) {
    next(error);
  }
};
export const getStaff = async (req, res, next) => {
  try {
    const staff = await StaffProfile.findOne(scope(req, { _id: req.params.id }))
      .populate("userId", "name email phone role isActive")
      .populate("departmentId", "name code isActive");
    if (!staff) {
      throw httpError(404, "Staff profile not found");
    }
    res.json({ success: true, data: { staff } });
  } catch (error) {
    next(error);
  }
};
export const updateStaff = async (req, res, next) => {
  try {
    if (
      Object.keys(req.body).some(
        (key) =>
          !["employeeId", "departmentId", "designation", "employmentType", "joiningDate"].includes(
            key
          )
      )
    ) {
      throw httpError(400, "Invalid staff fields");
    }
    const staff = await StaffProfile.findOneAndUpdate(
      scope(req, { _id: req.params.id }),
      req.body,
      { returnDocument: "after", runValidators: true }
    );
    if (!staff) {
      throw httpError(404, "Staff profile not found");
    }
    await writeAuditLog(req, {
      hospitalId: staff.hospitalId,
      action: "STAFF_UPDATED",
      resource: "StaffProfile",
      resourceId: staff._id,
    });
    res.json({ success: true, data: { staff } });
  } catch (error) {
    next(error);
  }
};
export const setStaffActive = async (req, res, next) => {
  try {
    if (typeof req.body.isActive !== "boolean") {
      throw httpError(400, "isActive must be a boolean");
    }
    const staff = await StaffProfile.findOneAndUpdate(
      scope(req, { _id: req.params.id }),
      { isActive: req.body.isActive },
      { returnDocument: "after" }
    );
    if (!staff) {
      throw httpError(404, "Staff profile not found");
    }
    await writeAuditLog(req, {
      hospitalId: staff.hospitalId,
      action: staff.isActive ? "STAFF_ACTIVATED" : "STAFF_DEACTIVATED",
      resource: "StaffProfile",
      resourceId: staff._id,
    });
    res.json({ success: true, data: { staff } });
  } catch (error) {
    next(error);
  }
};
