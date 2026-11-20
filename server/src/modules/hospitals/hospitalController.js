import Hospital from "./hospitalModel.js";
import User from "../users/userModel.js";
import { httpError } from "../../utils/httpError.js";
import { writeAuditLog } from "../../utils/audit.js";

const transitions = {
  PENDING: ["VERIFIED", "REJECTED", "SUSPENDED"],
  VERIFIED: ["SUSPENDED"],
  REJECTED: ["PENDING"],
  SUSPENDED: ["VERIFIED"],
};

export const createHospital = async (req, res, next) => {
  try {
    const hospital = await Hospital.create({ ...req.body, code: req.body.code.toUpperCase() });
    await writeAuditLog(req, {
      action: "HOSPITAL_CREATED",
      resource: "Hospital",
      resourceId: hospital._id,
      description: "Created hospital onboarding record",
    });
    res.status(201).json({ success: true, message: "Hospital created", data: { hospital } });
  } catch (error) {
    next(error);
  }
};

export const listHospitals = async (req, res, next) => {
  try {
    const filter = req.query.status ? { status: req.query.status } : {};
    const hospitals = await Hospital.find(filter).sort({ createdAt: -1 });
    res.json({ success: true, data: { hospitals } });
  } catch (error) {
    next(error);
  }
};

export const getHospital = async (req, res, next) => {
  try {
    if (req.user.role === "HOSPITAL_ADMIN" && String(req.user.hospitalId) !== req.params.id) {
      throw httpError(403, "Access restricted to assigned hospital");
    }
    const hospital = await Hospital.findById(req.params.id);
    if (!hospital) {
      throw httpError(404, "Hospital not found");
    }
    res.json({ success: true, data: { hospital } });
  } catch (error) {
    next(error);
  }
};

export const updateHospital = async (req, res, next) => {
  try {
    if (req.user.role === "HOSPITAL_ADMIN") {
      if (String(req.user.hospitalId) !== req.params.id) {
        throw httpError(403, "Access restricted to assigned hospital");
      }
      if ("isActive" in req.body) {
        throw httpError(403, "Hospital Admin cannot modify hospital active status");
      }
    }
    const hospital = await Hospital.findByIdAndUpdate(req.params.id, req.body, {
      new: true,
      runValidators: true,
    });
    if (!hospital) {
      throw httpError(404, "Hospital not found");
    }
    await writeAuditLog(req, {
      hospitalId: hospital._id,
      action: "HOSPITAL_UPDATED",
      resource: "Hospital",
      resourceId: hospital._id,
      description: "Updated hospital details",
    });
    res.json({ success: true, message: "Hospital updated", data: { hospital } });
  } catch (error) {
    next(error);
  }
};

export const changeHospitalStatus = async (req, res, next) => {
  try {
    const hospital = await Hospital.findById(req.params.id);
    if (!hospital) {
      throw httpError(404, "Hospital not found");
    }
    if (!transitions[hospital.status].includes(req.body.status)) {
      throw httpError(409, `Cannot change ${hospital.status} hospital to ${req.body.status}`);
    }
    const previousStatus = hospital.status;
    hospital.status = req.body.status;
    hospital.isActive = req.body.status === "VERIFIED";
    hospital.verifiedAt = req.body.status === "VERIFIED" ? new Date() : null;
    await hospital.save();
    await writeAuditLog(req, {
      hospitalId: hospital._id,
      action: `HOSPITAL_${req.body.status}`,
      resource: "Hospital",
      resourceId: hospital._id,
      description: "Changed hospital status",
      metadata: { previousStatus },
    });
    res.json({ success: true, message: "Hospital status updated", data: { hospital } });
  } catch (error) {
    next(error);
  }
};

export const assignHospitalAdmin = async (req, res, next) => {
  try {
    const hospital = await Hospital.findById(req.params.id);
    if (!hospital) {
      throw httpError(404, "Hospital not found");
    }
    const admin = await User.findById(req.body.userId);
    if (
      !admin ||
      admin.role !== "HOSPITAL_ADMIN" ||
      String(admin.hospitalId) !== String(hospital._id)
    ) {
      throw httpError(400, "Hospital Admin must belong to this hospital");
    }
    await writeAuditLog(req, {
      hospitalId: hospital._id,
      action: "HOSPITAL_ADMIN_ASSIGNED",
      resource: "User",
      resourceId: admin._id,
      description: "Assigned Hospital Admin",
    });
    res.json({
      success: true,
      message: "Hospital Admin assignment verified",
      data: { user: { id: admin._id, name: admin.name, email: admin.email } },
    });
  } catch (error) {
    next(error);
  }
};
