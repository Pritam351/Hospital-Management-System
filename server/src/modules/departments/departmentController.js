import Department from "./departmentModel.js";
import { buildTenantFilter } from "../../middleware/tenantScope.js";
import { httpError } from "../../utils/httpError.js";
import { writeAuditLog } from "../../utils/audit.js";
const scope = (req, filter = {}) => buildTenantFilter(req.user, filter);
export const createDepartment = async (req, res, next) => {
  try {
    const department = await Department.create({
      ...req.body,
      hospitalId: req.user.hospitalId,
      code: req.body.code.toUpperCase(),
    });
    await writeAuditLog(req, {
      hospitalId: department.hospitalId,
      action: "DEPARTMENT_CREATED",
      resource: "Department",
      resourceId: department._id,
    });
    res.status(201).json({ success: true, data: { department } });
  } catch (error) {
    next(error);
  }
};
export const listDepartments = async (req, res, next) => {
  try {
    const departments = await Department.find(
      scope(
        req,
        req.query.isActive === undefined ? {} : { isActive: req.query.isActive === "true" }
      )
    ).sort({ name: 1 });
    res.json({ success: true, data: { departments } });
  } catch (error) {
    next(error);
  }
};
export const getDepartment = async (req, res, next) => {
  try {
    const department = await Department.findOne(scope(req, { _id: req.params.id }));
    if (!department) {
      throw httpError(404, "Department not found");
    }
    res.json({ success: true, data: { department } });
  } catch (error) {
    next(error);
  }
};
export const updateDepartment = async (req, res, next) => {
  try {
    if (Object.keys(req.body).some((key) => !["name", "code", "description"].includes(key))) {
      throw httpError(400, "Invalid department fields");
    }
    const department = await Department.findOneAndUpdate(
      scope(req, { _id: req.params.id }),
      req.body,
      { returnDocument: "after", runValidators: true }
    );
    if (!department) {
      throw httpError(404, "Department not found");
    }
    await writeAuditLog(req, {
      hospitalId: department.hospitalId,
      action: "DEPARTMENT_UPDATED",
      resource: "Department",
      resourceId: department._id,
    });
    res.json({ success: true, data: { department } });
  } catch (error) {
    next(error);
  }
};
export const setDepartmentActive = async (req, res, next) => {
  try {
    if (typeof req.body.isActive !== "boolean") {
      throw httpError(400, "isActive must be a boolean");
    }
    const department = await Department.findOneAndUpdate(
      scope(req, { _id: req.params.id }),
      { isActive: req.body.isActive },
      { returnDocument: "after" }
    );
    if (!department) {
      throw httpError(404, "Department not found");
    }
    await writeAuditLog(req, {
      hospitalId: department.hospitalId,
      action: department.isActive ? "DEPARTMENT_ACTIVATED" : "DEPARTMENT_DEACTIVATED",
      resource: "Department",
      resourceId: department._id,
    });
    res.json({ success: true, data: { department } });
  } catch (error) {
    next(error);
  }
};
