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
export const syncMissingDoctorProfiles = async (req) => {
  try {
    const userScope = scope(req, { role: "DOCTOR" });
    const doctorUsers = await User.find(userScope).select(
      "_id name email phone hospitalId isActive"
    );
    for (const dUser of doctorUsers) {
      const exists = await DoctorProfile.exists({ userId: dUser._id });
      if (!exists) {
        const rawSuffix = dUser._id
          .toString()
          .replace(/[^a-zA-Z0-9]/g, "")
          .slice(-6)
          .toUpperCase();
        let regNo = `DOC-${rawSuffix || "000001"}`;
        let counter = 1;
        while (
          await DoctorProfile.exists({ hospitalId: dUser.hospitalId, registrationNumber: regNo })
        ) {
          regNo = `DOC-${rawSuffix || "000001"}-${counter++}`;
        }
        await DoctorProfile.create({
          hospitalId: dUser.hospitalId,
          userId: dUser._id,
          registrationNumber: regNo,
          specialisation: "General Medicine",
          approvalStatus: "PENDING",
          isActive: dUser.isActive ?? true,
        });
        await writeAuditLog(req, {
          hospitalId: dUser.hospitalId,
          action: "DOCTOR_PROFILE_AUTO_PROVISIONED",
          resource: "DoctorProfile",
          resourceId: dUser._id,
        });
      }
    }
  } catch (_err) {
    // Graceful catch so listDoctors continues safely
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

    let doctor = await DoctorProfile.findOne({ userId: user._id });
    if (doctor) {
      doctor.registrationNumber = req.body.registrationNumber.trim().toUpperCase();
      doctor.specialisation = req.body.specialisation.trim();
      if (req.body.departmentIds) {
        doctor.departmentIds = req.body.departmentIds;
      }
      if (req.body.qualifications) {
        doctor.qualifications = req.body.qualifications;
      }
      if (req.body.experienceYears !== undefined) {
        doctor.experienceYears = req.body.experienceYears;
      }
      if (req.body.consultationFee !== undefined) {
        doctor.consultationFee = req.body.consultationFee;
      }
      if (req.body.bio !== undefined) {
        doctor.bio = req.body.bio;
      }
      await doctor.save();
    } else {
      doctor = await DoctorProfile.create({
        ...req.body,
        hospitalId: req.user.hospitalId,
        registrationNumber: req.body.registrationNumber.trim().toUpperCase(),
      });
    }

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
    await syncMissingDoctorProfiles(req);

    const filter = scope(req, {});

    // Role-based visibility enforcement:
    // Only HOSPITAL_ADMIN and SUPER_ADMIN may view unapproved, rejected, or inactive doctors across the directory.
    // Receptionists, Patients, Nurses, Accountants, and other staff must only receive active, approved doctors.
    // Doctors may view approved active doctors, or their own profile.
    if (!["HOSPITAL_ADMIN", "SUPER_ADMIN"].includes(req.user.role)) {
      if (req.user.role === "DOCTOR") {
        // A doctor can see their own profile or any active approved doctor in the hospital
        filter.$or = [{ userId: req.user._id }, { approvalStatus: "APPROVED", isActive: true }];
      } else {
        // Receptionist, Nurse, Patient, Accountant, etc.
        filter.approvalStatus = "APPROVED";
        filter.isActive = true;
      }
    }

    if (req.query.specialisation) {
      filter.specialisation = new RegExp(req.query.specialisation, "i");
    }
    if (req.query.approvalStatus && ["HOSPITAL_ADMIN", "SUPER_ADMIN"].includes(req.user.role)) {
      filter.approvalStatus = req.query.approvalStatus;
    }
    if (
      req.query.isActive !== undefined &&
      ["HOSPITAL_ADMIN", "SUPER_ADMIN"].includes(req.user.role)
    ) {
      filter.isActive = req.query.isActive === "true";
    }
    const doctors = await DoctorProfile.find(filter)
      .populate("userId", "name email phone role isActive")
      .populate("departmentIds", "name code isActive");

    const validDoctors = doctors.filter((d) => d.userId !== null && d.userId !== undefined);

    res.json({ success: true, data: { doctors: validDoctors } });
  } catch (error) {
    next(error);
  }
};
export const getDoctor = async (req, res, next) => {
  try {
    let doctor = await DoctorProfile.findOne(scope(req, { _id: req.params.id }))
      .populate("userId", "name email phone")
      .populate("departmentIds", "name code");
    if (!doctor) {
      doctor = await DoctorProfile.findOne(scope(req, { userId: req.params.id }))
        .populate("userId", "name email phone")
        .populate("departmentIds", "name code");
    }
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
      { returnDocument: "after", runValidators: true }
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
      { returnDocument: "after" }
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
