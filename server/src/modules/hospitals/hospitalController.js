import mongoose from "mongoose";
import Hospital from "./hospitalModel.js";
import User from "../users/userModel.js";
import Patient from "../patients/patientModel.js";
import Appointment from "../appointments/appointmentModel.js";
import DoctorProfile from "../doctors/doctorProfileModel.js";
import StaffProfile from "../staff/staffProfileModel.js";
import Payment from "../billing/paymentModel.js";
import Invoice from "../billing/invoiceModel.js";
import { createUserAccount } from "../auth/authService.js";
import { httpError } from "../../utils/httpError.js";
import { writeAuditLog } from "../../utils/audit.js";

const transitions = {
  PENDING: ["VERIFIED", "REJECTED", "SUSPENDED"],
  VERIFIED: ["SUSPENDED"],
  REJECTED: ["PENDING"],
  SUSPENDED: ["VERIFIED"],
};

const STAFF_ROLES = ["NURSE", "RECEPTIONIST", "LAB_TECHNICIAN", "PHARMACIST", "ACCOUNTANT"];

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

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
    const page = Math.max(Number(req.query.page) || 1, 1);
    const limit = Math.min(Math.max(Number(req.query.limit) || 20, 1), 100);
    const filter = {};

    if (req.query.status) {
      filter.status = req.query.status;
    }
    if (req.query.isActive !== undefined && req.query.isActive !== "") {
      filter.isActive = req.query.isActive === "true";
    }
    if (req.query.search && req.query.search.trim()) {
      const pattern = new RegExp(escapeRegex(req.query.search.trim()), "i");
      filter.$or = [
        { name: pattern },
        { code: pattern },
        { email: pattern },
        { "address.city": pattern },
      ];
    }

    const [hospitalDocs, total] = await Promise.all([
      Hospital.find(filter)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      Hospital.countDocuments(filter),
    ]);

    const hospitalIds = hospitalDocs.map((h) => h._id);
    if (hospitalIds.length === 0) {
      return res.json({
        success: true,
        data: {
          hospitals: [],
          pagination: { page, limit, total, pages: Math.ceil(total / limit) },
        },
      });
    }

    const [admins, userCountsAgg, patientAgg, apptAgg, paymentAgg, invoiceAgg] = await Promise.all([
      User.find({ hospitalId: { $in: hospitalIds }, role: "HOSPITAL_ADMIN" })
        .select("hospitalId name email phone isActive")
        .lean(),
      User.aggregate([
        { $match: { hospitalId: { $in: hospitalIds } } },
        { $group: { _id: { hospitalId: "$hospitalId", role: "$role" }, count: { $sum: 1 } } },
      ]),
      Patient.aggregate([
        { $match: { hospitalId: { $in: hospitalIds } } },
        { $group: { _id: "$hospitalId", count: { $sum: 1 } } },
      ]),
      Appointment.aggregate([
        { $match: { hospitalId: { $in: hospitalIds }, status: { $ne: "CANCELLED" } } },
        { $group: { _id: "$hospitalId", count: { $sum: 1 } } },
      ]),
      Payment.aggregate([
        { $match: { hospitalId: { $in: hospitalIds } } },
        {
          $project: {
            hospitalId: 1,
            amount: 1,
            refunded: { $ifNull: [{ $sum: "$refunds.amount" }, 0] },
          },
        },
        {
          $group: {
            _id: "$hospitalId",
            gross: { $sum: "$amount" },
            refunded: { $sum: "$refunded" },
          },
        },
      ]),
      Invoice.aggregate([
        {
          $match: {
            hospitalId: { $in: hospitalIds },
            status: { $in: ["ISSUED", "PARTIALLY_PAID"] },
            outstandingBalance: { $gt: 0 },
          },
        },
        { $group: { _id: "$hospitalId", outstanding: { $sum: "$outstandingBalance" } } },
      ]),
    ]);

    const adminMap = new Map();
    for (const admin of admins) {
      const hid = String(admin.hospitalId);
      if (!adminMap.has(hid)) adminMap.set(hid, []);
      adminMap.get(hid).push({
        id: admin._id,
        name: admin.name,
        email: admin.email,
        phone: admin.phone,
        isActive: admin.isActive,
      });
    }

    const roleMap = new Map();
    for (const row of userCountsAgg) {
      const hid = String(row._id.hospitalId);
      if (!roleMap.has(hid)) roleMap.set(hid, { doctors: 0, staff: 0 });
      const entry = roleMap.get(hid);
      if (row._id.role === "DOCTOR") entry.doctors += row.count;
      else if (STAFF_ROLES.includes(row._id.role)) entry.staff += row.count;
    }

    const patientMap = new Map(patientAgg.map((r) => [String(r._id), r.count]));
    const apptMap = new Map(apptAgg.map((r) => [String(r._id), r.count]));
    const payMap = new Map(
      paymentAgg.map((r) => [String(r._id), Math.max((r.gross || 0) - (r.refunded || 0), 0)])
    );
    const invMap = new Map(invoiceAgg.map((r) => [String(r._id), r.outstanding || 0]));

    const hospitals = hospitalDocs.map((h) => {
      const hid = String(h._id);
      const roles = roleMap.get(hid) || { doctors: 0, staff: 0 };
      return {
        ...h,
        admins: adminMap.get(hid) || [],
        doctorCount: roles.doctors,
        staffCount: roles.staff,
        patientCount: patientMap.get(hid) || 0,
        appointmentCount: apptMap.get(hid) || 0,
        collectedRevenue: payMap.get(hid) || 0,
        outstandingBalance: invMap.get(hid) || 0,
      };
    });

    res.json({
      success: true,
      data: { hospitals, pagination: { page, limit, total, pages: Math.ceil(total / limit) } },
    });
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

export const getHospitalOverview = async (req, res, next) => {
  try {
    if (req.user.role === "HOSPITAL_ADMIN" && String(req.user.hospitalId) !== req.params.id) {
      throw httpError(403, "Access restricted to assigned hospital");
    }
    const hospital = await Hospital.findById(req.params.id).lean();
    if (!hospital) {
      throw httpError(404, "Hospital not found");
    }

    const hid = new mongoose.Types.ObjectId(req.params.id);

    const [
      admins,
      doctors,
      staffUsers,
      staffProfiles,
      patients,
      patientTotal,
      appointments,
      appointmentStatusAgg,
      paymentAgg,
      paymentMethodAgg,
      invoiceAgg,
    ] = await Promise.all([
      User.find({ hospitalId: hid, role: "HOSPITAL_ADMIN" })
        .select("name email phone isActive isEmailVerified createdAt")
        .sort({ createdAt: -1 })
        .lean(),
      DoctorProfile.find({ hospitalId: hid })
        .populate("userId", "name email phone isActive")
        .populate("departmentIds", "name code")
        .sort({ createdAt: -1 })
        .lean(),
      User.find({ hospitalId: hid, role: { $in: STAFF_ROLES } })
        .select("name email phone role isActive createdAt")
        .sort({ createdAt: -1 })
        .lean(),
      StaffProfile.find({ hospitalId: hid }).populate("departmentId", "name code").lean(),
      Patient.find({ hospitalId: hid })
        .select("mrn firstName lastName gender phone isActive createdAt")
        .sort({ createdAt: -1 })
        .limit(50)
        .lean(),
      Patient.countDocuments({ hospitalId: hid }),
      Appointment.find({ hospitalId: hid })
        .populate("patientId", "mrn firstName lastName")
        .populate({
          path: "doctorId",
          select: "specialisation userId",
          populate: { path: "userId", select: "name" },
        })
        .sort({ startAt: -1 })
        .limit(50)
        .lean(),
      Appointment.aggregate([
        { $match: { hospitalId: hid } },
        { $group: { _id: "$status", count: { $sum: 1 } } },
      ]),
      Payment.aggregate([
        { $match: { hospitalId: hid } },
        {
          $project: {
            amount: 1,
            refunded: { $ifNull: [{ $sum: "$refunds.amount" }, 0] },
          },
        },
        {
          $group: {
            _id: null,
            gross: { $sum: "$amount" },
            refunded: { $sum: "$refunded" },
            count: { $sum: 1 },
          },
        },
      ]),
      Payment.aggregate([
        { $match: { hospitalId: hid } },
        {
          $project: {
            method: 1,
            amount: 1,
            refunded: { $ifNull: [{ $sum: "$refunds.amount" }, 0] },
          },
        },
        {
          $group: {
            _id: "$method",
            count: { $sum: 1 },
            grossAmount: { $sum: "$amount" },
            refundedAmount: { $sum: "$refunded" },
          },
        },
      ]),
      Invoice.aggregate([
        {
          $match: {
            hospitalId: hid,
            status: { $in: ["ISSUED", "PARTIALLY_PAID"] },
            outstandingBalance: { $gt: 0 },
          },
        },
        {
          $group: {
            _id: null,
            outstanding: { $sum: "$outstandingBalance" },
            count: { $sum: 1 },
          },
        },
      ]),
    ]);

    const profileByUserId = new Map(staffProfiles.map((p) => [String(p.userId), p]));
    const staffByRole = {
      NURSE: [],
      RECEPTIONIST: [],
      LAB_TECHNICIAN: [],
      PHARMACIST: [],
      ACCOUNTANT: [],
    };
    for (const u of staffUsers) {
      const profile = profileByUserId.get(String(u._id));
      const item = {
        ...u,
        employeeId: profile?.employeeId || null,
        designation: profile?.designation || null,
        department: profile?.departmentId || null,
      };
      if (staffByRole[u.role]) {
        staffByRole[u.role].push(item);
      }
    }

    const payTotals = paymentAgg[0] || { gross: 0, refunded: 0, count: 0 };
    const invTotals = invoiceAgg[0] || { outstanding: 0, count: 0 };
    const appointmentTotal = appointmentStatusAgg.reduce((sum, s) => sum + s.count, 0);

    res.json({
      success: true,
      data: {
        hospital,
        admins,
        doctors,
        staffByRole,
        patients,
        patientTotal,
        appointments,
        appointmentTotal,
        appointmentStatusBreakdown: Object.fromEntries(
          appointmentStatusAgg.map((s) => [s._id, s.count])
        ),
        financialSummary: {
          grossCollected: payTotals.gross || 0,
          refundTotals: payTotals.refunded || 0,
          collectedRevenue: Math.max((payTotals.gross || 0) - (payTotals.refunded || 0), 0),
          outstandingBalance: invTotals.outstanding || 0,
          openInvoiceCount: invTotals.count || 0,
          paymentCount: payTotals.count || 0,
          paymentMethodBreakdown: paymentMethodAgg.map((m) => ({
            method: m._id,
            count: m.count,
            netAmount: Math.max((m.grossAmount || 0) - (m.refundedAmount || 0), 0),
          })),
          expenseTrackingAvailable: false,
        },
      },
    });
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
      returnDocument: "after",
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

export const createHospitalAdmin = async (req, res, next) => {
  try {
    const hospital = await Hospital.findById(req.params.id);
    if (!hospital) {
      throw httpError(404, "Hospital not found");
    }

    const { name, email, phone = null, password } = req.body;
    const user = await createUserAccount({
      name,
      email,
      phone,
      password,
      role: "HOSPITAL_ADMIN",
      hospitalId: String(hospital._id),
    });

    await writeAuditLog(req, {
      hospitalId: hospital._id,
      action: "HOSPITAL_ADMIN_CREATED",
      resource: "User",
      resourceId: user.id,
      description: `Created Hospital Admin ${user.email} for ${hospital.code}`,
    });

    res.status(201).json({
      success: true,
      message: "Hospital Administrator created",
      data: { user },
    });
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
