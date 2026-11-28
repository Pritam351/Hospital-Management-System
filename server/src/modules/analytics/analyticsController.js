import mongoose from "mongoose";
import Hospital from "../hospitals/hospitalModel.js";
import User from "../users/userModel.js";
import Patient from "../patients/patientModel.js";
import Appointment from "../appointments/appointmentModel.js";
import Payment from "../billing/paymentModel.js";
import Invoice from "../billing/invoiceModel.js";
import { DEFAULT_TIMEZONE, IST_OFFSET_MS } from "../../utils/timezone.js";
import { httpError } from "../../utils/httpError.js";

const STAFF_ROLES = [
  "HOSPITAL_ADMIN",
  "NURSE",
  "RECEPTIONIST",
  "LAB_TECHNICIAN",
  "PHARMACIST",
  "ACCOUNTANT",
];

const getIstBoundaries = (monthsInput = 6) => {
  const months = Math.min(Math.max(Number(monthsInput) || 6, 1), 24);
  const now = new Date();
  const istNow = new Date(now.getTime() + IST_OFFSET_MS);

  const year = istNow.getUTCFullYear();
  const month = istNow.getUTCMonth();
  const day = istNow.getUTCDate();

  const todayStart = new Date(Date.UTC(year, month, day, 0, 0, 0, 0) - IST_OFFSET_MS);
  const todayEnd = new Date(todayStart.getTime() + 24 * 60 * 60 * 1000);

  const monthStart = new Date(Date.UTC(year, month, 1, 0, 0, 0, 0) - IST_OFFSET_MS);
  const monthEnd = new Date(Date.UTC(year, month + 1, 1, 0, 0, 0, 0) - IST_OFFSET_MS);

  const trendStart = new Date(Date.UTC(year, month - (months - 1), 1, 0, 0, 0, 0) - IST_OFFSET_MS);

  const monthKeys = [];
  for (let i = months - 1; i >= 0; i -= 1) {
    const d = new Date(Date.UTC(year, month - i, 1));
    monthKeys.push(`${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`);
  }

  return { months, todayStart, todayEnd, monthStart, monthEnd, trendStart, monthKeys };
};

const parseDateRange = (query) => {
  const { months, todayStart, todayEnd, monthStart, monthEnd, trendStart, monthKeys } =
    getIstBoundaries(query.months);

  let rangeStart = trendStart;
  let rangeEnd = monthEnd;

  if (query.startDate) {
    const parsed = new Date(`${query.startDate}T00:00:00.000Z`);
    if (Number.isNaN(parsed.getTime())) {
      throw httpError(400, "Invalid startDate format (expected YYYY-MM-DD)");
    }
    rangeStart = new Date(parsed.getTime() - IST_OFFSET_MS);
  }

  if (query.endDate) {
    const parsed = new Date(`${query.endDate}T00:00:00.000Z`);
    if (Number.isNaN(parsed.getTime())) {
      throw httpError(400, "Invalid endDate format (expected YYYY-MM-DD)");
    }
    rangeEnd = new Date(parsed.getTime() + 24 * 60 * 60 * 1000 - IST_OFFSET_MS);
  }

  if (rangeStart >= rangeEnd) {
    throw httpError(400, "startDate must be earlier than endDate");
  }

  return {
    months,
    todayStart,
    todayEnd,
    monthStart,
    monthEnd,
    rangeStart,
    rangeEnd,
    monthKeys,
  };
};

const monthGroupExpr = (field) => ({
  $dateToString: {
    format: "%Y-%m",
    date: field,
    timezone: DEFAULT_TIMEZONE,
  },
});

const fillMonthlySeries = (monthKeys, rows, mapper) => {
  const byMonth = new Map(rows.map((r) => [r._id, r]));
  return monthKeys.map((month) => mapper(month, byMonth.get(month) || {}));
};

export const getPlatformAnalytics = async (req, res, next) => {
  try {
    const { todayStart, todayEnd, monthStart, monthEnd, rangeStart, rangeEnd, monthKeys } =
      parseDateRange(req.query);

    const [
      hospitals,
      userRoleAgg,
      hospitalUserAgg,
      patientTotal,
      hospitalPatientAgg,
      monthlyPatientAgg,
      apptTodayCount,
      apptMonthCount,
      monthlyApptAgg,
      hospitalApptAgg,
      departmentApptAgg,
      monthlyPaymentAgg,
      monthCollectedAgg,
      hospitalPaymentAgg,
      invoiceOutstandingAgg,
    ] = await Promise.all([
      Hospital.find({})
        .select("name code status isActive createdAt")
        .sort({ createdAt: -1 })
        .lean(),
      User.aggregate([{ $group: { _id: "$role", count: { $sum: 1 } } }]),
      User.aggregate([
        { $match: { hospitalId: { $ne: null } } },
        {
          $group: {
            _id: { hospitalId: "$hospitalId", role: "$role" },
            count: { $sum: 1 },
          },
        },
      ]),
      Patient.countDocuments({}),
      Patient.aggregate([{ $group: { _id: "$hospitalId", count: { $sum: 1 } } }]),
      Patient.aggregate([
        { $match: { createdAt: { $gte: rangeStart, $lt: rangeEnd } } },
        { $group: { _id: monthGroupExpr("$createdAt"), count: { $sum: 1 } } },
        { $sort: { _id: 1 } },
      ]),
      Appointment.countDocuments({
        startAt: { $gte: todayStart, $lt: todayEnd },
        status: { $ne: "CANCELLED" },
      }),
      Appointment.countDocuments({
        startAt: { $gte: monthStart, $lt: monthEnd },
        status: { $ne: "CANCELLED" },
      }),
      Appointment.aggregate([
        {
          $match: {
            startAt: { $gte: rangeStart, $lt: rangeEnd },
            status: { $ne: "CANCELLED" },
          },
        },
        {
          $group: {
            _id: monthGroupExpr("$startAt"),
            total: { $sum: 1 },
            completed: { $sum: { $cond: [{ $eq: ["$status", "COMPLETED"] }, 1, 0] } },
          },
        },
        { $sort: { _id: 1 } },
      ]),
      Appointment.aggregate([
        { $match: { status: { $ne: "CANCELLED" } } },
        {
          $group: {
            _id: "$hospitalId",
            total: { $sum: 1 },
            completed: { $sum: { $cond: [{ $eq: ["$status", "COMPLETED"] }, 1, 0] } },
          },
        },
      ]),
      Appointment.aggregate([
        {
          $match: {
            startAt: { $gte: rangeStart, $lt: rangeEnd },
            status: { $ne: "CANCELLED" },
          },
        },
        {
          $lookup: {
            from: "doctorprofiles",
            localField: "doctorId",
            foreignField: "_id",
            as: "doctor",
          },
        },
        { $unwind: { path: "$doctor", preserveNullAndEmptyArrays: false } },
        { $unwind: { path: "$doctor.departmentIds", preserveNullAndEmptyArrays: false } },
        {
          $lookup: {
            from: "departments",
            localField: "doctor.departmentIds",
            foreignField: "_id",
            as: "department",
          },
        },
        { $unwind: { path: "$department", preserveNullAndEmptyArrays: false } },
        {
          $group: {
            _id: { name: "$department.name", code: "$department.code" },
            count: { $sum: 1 },
          },
        },
        { $sort: { count: -1 } },
        { $limit: 12 },
      ]),
      Payment.aggregate([
        { $match: { createdAt: { $gte: rangeStart, $lt: rangeEnd } } },
        {
          $project: {
            createdAt: 1,
            amount: 1,
            refunded: { $ifNull: [{ $sum: "$refunds.amount" }, 0] },
          },
        },
        {
          $group: {
            _id: monthGroupExpr("$createdAt"),
            gross: { $sum: "$amount" },
            refunded: { $sum: "$refunded" },
          },
        },
        {
          $project: {
            gross: 1,
            refunded: 1,
            net: { $max: [{ $subtract: ["$gross", "$refunded"] }, 0] },
          },
        },
        { $sort: { _id: 1 } },
      ]),
      Payment.aggregate([
        { $match: { createdAt: { $gte: monthStart, $lt: monthEnd } } },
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
          },
        },
      ]),
      Payment.aggregate([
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
            status: { $in: ["ISSUED", "PARTIALLY_PAID"] },
            outstandingBalance: { $gt: 0 },
          },
        },
        {
          $group: {
            _id: "$hospitalId",
            outstanding: { $sum: "$outstandingBalance" },
            count: { $sum: 1 },
          },
        },
      ]),
    ]);

    const roleCountMap = new Map(userRoleAgg.map((r) => [r._id, r.count]));
    const totalUsers = userRoleAgg.reduce((sum, r) => sum + r.count, 0);
    const totalDoctors = roleCountMap.get("DOCTOR") || 0;
    const totalStaff = STAFF_ROLES.reduce((sum, role) => sum + (roleCountMap.get(role) || 0), 0);

    const monthPay = monthCollectedAgg[0] || { gross: 0, refunded: 0 };
    const monthlyCollectedRevenue = Math.max((monthPay.gross || 0) - (monthPay.refunded || 0), 0);
    const outstandingInvoiceBalances = invoiceOutstandingAgg.reduce(
      (sum, r) => sum + (r.outstanding || 0),
      0
    );

    const hospitalUserMap = new Map();
    for (const row of hospitalUserAgg) {
      const hid = String(row._id.hospitalId);
      if (!hospitalUserMap.has(hid)) {
        hospitalUserMap.set(hid, { doctors: 0, staff: 0, admins: 0, patients: 0 });
      }
      const entry = hospitalUserMap.get(hid);
      if (row._id.role === "DOCTOR") entry.doctors += row.count;
      else if (row._id.role === "HOSPITAL_ADMIN") {
        entry.admins += row.count;
        entry.staff += row.count;
      } else if (STAFF_ROLES.includes(row._id.role)) {
        entry.staff += row.count;
      }
    }

    const patientMap = new Map(hospitalPatientAgg.map((r) => [String(r._id), r.count]));
    const apptMap = new Map(hospitalApptAgg.map((r) => [String(r._id), r]));
    const payMap = new Map(
      hospitalPaymentAgg.map((r) => [
        String(r._id),
        Math.max((r.gross || 0) - (r.refunded || 0), 0),
      ])
    );
    const invMap = new Map(invoiceOutstandingAgg.map((r) => [String(r._id), r.outstanding || 0]));

    const hospitalActivityOverview = hospitals.map((h) => {
      const hid = String(h._id);
      const u = hospitalUserMap.get(hid) || { doctors: 0, staff: 0, admins: 0 };
      const appts = apptMap.get(hid) || { total: 0, completed: 0 };
      return {
        hospitalId: hid,
        name: h.name,
        code: h.code,
        status: h.status,
        isActive: h.isActive,
        doctorCount: u.doctors,
        staffCount: u.staff,
        adminCount: u.admins,
        patientCount: patientMap.get(hid) || 0,
        appointmentCount: appts.total,
        completedAppointments: appts.completed,
        collectedRevenue: payMap.get(hid) || 0,
        outstandingBalance: invMap.get(hid) || 0,
      };
    });

    res.json({
      success: true,
      data: {
        kpis: {
          totalHospitals: hospitals.length,
          activeHospitals: hospitals.filter((h) => h.isActive).length,
          totalUsers,
          totalDoctors,
          totalStaff,
          totalPatients: patientTotal,
          appointmentsToday: apptTodayCount,
          monthlyAppointments: apptMonthCount,
          monthlyCollectedRevenue,
          outstandingInvoiceBalances,
          expenseTrackingAvailable: false,
          expenseNotice:
            "Expense tracking is not available because no expense module is configured in MEDCORE HMS.",
        },
        charts: {
          monthlyPatients: fillMonthlySeries(monthKeys, monthlyPatientAgg, (month, r) => ({
            month,
            count: r.count || 0,
          })),
          monthlyAppointments: fillMonthlySeries(monthKeys, monthlyApptAgg, (month, r) => ({
            month,
            total: r.total || 0,
            completed: r.completed || 0,
          })),
          monthlyRevenue: fillMonthlySeries(monthKeys, monthlyPaymentAgg, (month, r) => ({
            month,
            gross: r.gross || 0,
            refunded: r.refunded || 0,
            net: r.net || 0,
          })),
          hospitalRevenueComparison: hospitalActivityOverview.map((h) => ({
            hospitalId: h.hospitalId,
            name: h.name,
            code: h.code,
            collectedRevenue: h.collectedRevenue,
            outstandingBalance: h.outstandingBalance,
          })),
          hospitalPatientComparison: hospitalActivityOverview.map((h) => ({
            hospitalId: h.hospitalId,
            name: h.name,
            code: h.code,
            patientCount: h.patientCount,
          })),
          departmentAppointments: departmentApptAgg.map((d) => ({
            department: d._id.name,
            code: d._id.code,
            count: d.count,
          })),
        },
        hospitalActivityOverview,
      },
    });
  } catch (error) {
    next(error);
  }
};

export const getFinancialOverview = async (req, res, next) => {
  try {
    const { monthStart, monthEnd, rangeStart, rangeEnd, monthKeys } = parseDateRange(req.query);

    const baseMatch = {};
    if (req.query.hospitalId) {
      if (!mongoose.Types.ObjectId.isValid(req.query.hospitalId)) {
        throw httpError(400, "Invalid hospital ID filter");
      }
      baseMatch.hospitalId = new mongoose.Types.ObjectId(req.query.hospitalId);
    }

    const [
      hospitals,
      paymentTotalsAgg,
      monthlyCollectionsAgg,
      paymentMethodAgg,
      hospitalPaymentsAgg,
      monthlyTrendAgg,
      invoiceOutstandingAgg,
    ] = await Promise.all([
      Hospital.find(baseMatch.hospitalId ? { _id: baseMatch.hospitalId } : {})
        .select("name code status isActive")
        .sort({ name: 1 })
        .lean(),
      Payment.aggregate([
        { $match: baseMatch },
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
        {
          $match: {
            ...baseMatch,
            createdAt: { $gte: monthStart, $lt: monthEnd },
          },
        },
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
          },
        },
      ]),
      Payment.aggregate([
        { $match: baseMatch },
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
        {
          $project: {
            method: "$_id",
            count: 1,
            grossAmount: 1,
            refundedAmount: 1,
            netAmount: { $max: [{ $subtract: ["$grossAmount", "$refundedAmount"] }, 0] },
          },
        },
        { $sort: { netAmount: -1 } },
      ]),
      Payment.aggregate([
        { $match: baseMatch },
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
            paymentCount: { $sum: 1 },
            grossAmount: { $sum: "$amount" },
            refundedAmount: { $sum: "$refunded" },
          },
        },
      ]),
      Payment.aggregate([
        {
          $match: {
            ...baseMatch,
            createdAt: { $gte: rangeStart, $lt: rangeEnd },
          },
        },
        {
          $project: {
            createdAt: 1,
            amount: 1,
            refunded: { $ifNull: [{ $sum: "$refunds.amount" }, 0] },
          },
        },
        {
          $group: {
            _id: monthGroupExpr("$createdAt"),
            gross: { $sum: "$amount" },
            refunded: { $sum: "$refunded" },
          },
        },
        {
          $project: {
            gross: 1,
            refunded: 1,
            net: { $max: [{ $subtract: ["$gross", "$refunded"] }, 0] },
          },
        },
        { $sort: { _id: 1 } },
      ]),
      Invoice.aggregate([
        {
          $match: {
            ...baseMatch,
            status: { $in: ["ISSUED", "PARTIALLY_PAID"] },
            outstandingBalance: { $gt: 0 },
          },
        },
        {
          $group: {
            _id: "$hospitalId",
            outstandingBalance: { $sum: "$outstandingBalance" },
            openInvoiceCount: { $sum: 1 },
          },
        },
      ]),
    ]);

    const totals = paymentTotalsAgg[0] || { gross: 0, refunded: 0, count: 0 };
    const monthTotals = monthlyCollectionsAgg[0] || { gross: 0, refunded: 0 };
    const outstandingTotal = invoiceOutstandingAgg.reduce(
      (sum, r) => sum + (r.outstandingBalance || 0),
      0
    );

    const payByHospital = new Map(hospitalPaymentsAgg.map((r) => [String(r._id), r]));
    const outByHospital = new Map(invoiceOutstandingAgg.map((r) => [String(r._id), r]));

    const hospitalCollections = hospitals.map((h) => {
      const hid = String(h._id);
      const pay = payByHospital.get(hid) || { paymentCount: 0, grossAmount: 0, refundedAmount: 0 };
      const out = outByHospital.get(hid) || { outstandingBalance: 0, openInvoiceCount: 0 };
      return {
        hospitalId: hid,
        name: h.name,
        code: h.code,
        status: h.status,
        isActive: h.isActive,
        paymentCount: pay.paymentCount,
        grossCollected: pay.grossAmount,
        refundedAmount: pay.refundedAmount,
        netCollected: Math.max((pay.grossAmount || 0) - (pay.refundedAmount || 0), 0),
        outstandingBalance: out.outstandingBalance,
        openInvoiceCount: out.openInvoiceCount,
      };
    });

    res.json({
      success: true,
      data: {
        summary: {
          totalGrossCollected: totals.gross || 0,
          refundTotals: totals.refunded || 0,
          totalCollectedRevenue: Math.max((totals.gross || 0) - (totals.refunded || 0), 0),
          monthlyCollections: Math.max((monthTotals.gross || 0) - (monthTotals.refunded || 0), 0),
          outstandingBalances: outstandingTotal,
          paymentCount: totals.count || 0,
          expenseTrackingAvailable: false,
          expenseNotice:
            "Expense tracking is not available because no expense ledger module exists in MEDCORE HMS.",
        },
        hospitalCollections,
        paymentMethodBreakdown: paymentMethodAgg.map((m) => ({
          method: m.method,
          count: m.count,
          grossAmount: m.grossAmount,
          refundedAmount: m.refundedAmount,
          netAmount: m.netAmount,
        })),
        monthlyCollectionsTrend: fillMonthlySeries(monthKeys, monthlyTrendAgg, (month, r) => ({
          month,
          gross: r.gross || 0,
          refunded: r.refunded || 0,
          net: r.net || 0,
        })),
      },
    });
  } catch (error) {
    next(error);
  }
};

const resolveScopedHospitalId = (req) => {
  if (!req.user?.hospitalId) {
    throw httpError(403, "Hospital access is not assigned to this user");
  }
  const assignedId = String(req.user.hospitalId);
  const requestedQueryId = req.query?.hospitalId ? String(req.query.hospitalId).trim() : "";
  const requestedBodyId = req.body?.hospitalId ? String(req.body.hospitalId).trim() : "";
  if (
    (requestedQueryId && requestedQueryId !== assignedId) ||
    (requestedBodyId && requestedBodyId !== assignedId)
  ) {
    throw httpError(403, "Cross-hospital analytics selection is not permitted");
  }
  if (!mongoose.Types.ObjectId.isValid(assignedId)) {
    throw httpError(400, "Invalid assigned hospital ID");
  }
  return new mongoose.Types.ObjectId(assignedId);
};

export const getHospitalAnalytics = async (req, res, next) => {
  try {
    const hid = resolveScopedHospitalId(req);
    const { todayStart, todayEnd, rangeStart, rangeEnd, monthKeys } = parseDateRange(req.query);

    const [
      hospital,
      totalPatients,
      monthlyPatientAgg,
      apptTodayCount,
      apptStatusAgg,
      monthlyApptAgg,
      departmentApptAgg,
      doctorWorkloadAgg,
      paymentTotalsAgg,
      monthlyPaymentAgg,
      paymentMethodAgg,
      invoiceStatusAgg,
    ] = await Promise.all([
      Hospital.findById(hid).select("name code status isActive").lean(),
      Patient.countDocuments({ hospitalId: hid }),
      Patient.aggregate([
        { $match: { hospitalId: hid, createdAt: { $gte: rangeStart, $lt: rangeEnd } } },
        { $group: { _id: monthGroupExpr("$createdAt"), count: { $sum: 1 } } },
        { $sort: { _id: 1 } },
      ]),
      Appointment.countDocuments({
        hospitalId: hid,
        startAt: { $gte: todayStart, $lt: todayEnd },
        status: { $ne: "CANCELLED" },
      }),
      Appointment.aggregate([
        { $match: { hospitalId: hid } },
        { $group: { _id: "$status", count: { $sum: 1 } } },
      ]),
      Appointment.aggregate([
        {
          $match: {
            hospitalId: hid,
            startAt: { $gte: rangeStart, $lt: rangeEnd },
            status: { $ne: "CANCELLED" },
          },
        },
        {
          $group: {
            _id: monthGroupExpr("$startAt"),
            total: { $sum: 1 },
            completed: { $sum: { $cond: [{ $eq: ["$status", "COMPLETED"] }, 1, 0] } },
          },
        },
        { $sort: { _id: 1 } },
      ]),
      Appointment.aggregate([
        {
          $match: {
            hospitalId: hid,
            startAt: { $gte: rangeStart, $lt: rangeEnd },
            status: { $ne: "CANCELLED" },
          },
        },
        {
          $lookup: {
            from: "doctorprofiles",
            localField: "doctorId",
            foreignField: "_id",
            as: "doctor",
          },
        },
        { $unwind: { path: "$doctor", preserveNullAndEmptyArrays: false } },
        { $unwind: { path: "$doctor.departmentIds", preserveNullAndEmptyArrays: false } },
        {
          $lookup: {
            from: "departments",
            localField: "doctor.departmentIds",
            foreignField: "_id",
            as: "department",
          },
        },
        { $unwind: { path: "$department", preserveNullAndEmptyArrays: false } },
        { $match: { "department.hospitalId": hid } },
        {
          $group: {
            _id: { name: "$department.name", code: "$department.code" },
            count: { $sum: 1 },
          },
        },
        { $sort: { count: -1 } },
        { $limit: 12 },
      ]),
      Appointment.aggregate([
        {
          $match: {
            hospitalId: hid,
            startAt: { $gte: rangeStart, $lt: rangeEnd },
            status: { $ne: "CANCELLED" },
          },
        },
        {
          $group: {
            _id: "$doctorId",
            total: { $sum: 1 },
            completed: { $sum: { $cond: [{ $eq: ["$status", "COMPLETED"] }, 1, 0] } },
          },
        },
        { $sort: { total: -1 } },
        { $limit: 12 },
        {
          $lookup: {
            from: "doctorprofiles",
            localField: "_id",
            foreignField: "_id",
            as: "doctor",
          },
        },
        { $unwind: { path: "$doctor", preserveNullAndEmptyArrays: true } },
        {
          $lookup: {
            from: "users",
            localField: "doctor.userId",
            foreignField: "_id",
            as: "user",
          },
        },
        { $unwind: { path: "$user", preserveNullAndEmptyArrays: true } },
        {
          $project: {
            doctorId: "$_id",
            name: { $ifNull: ["$user.name", "Doctor"] },
            specialisation: { $ifNull: ["$doctor.specialisation", "General"] },
            total: 1,
            completed: 1,
          },
        },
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
        { $match: { hospitalId: hid, createdAt: { $gte: rangeStart, $lt: rangeEnd } } },
        {
          $project: {
            createdAt: 1,
            amount: 1,
            refunded: { $ifNull: [{ $sum: "$refunds.amount" }, 0] },
          },
        },
        {
          $group: {
            _id: monthGroupExpr("$createdAt"),
            gross: { $sum: "$amount" },
            refunded: { $sum: "$refunded" },
          },
        },
        {
          $project: {
            gross: 1,
            refunded: 1,
            net: { $max: [{ $subtract: ["$gross", "$refunded"] }, 0] },
          },
        },
        { $sort: { _id: 1 } },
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
        {
          $project: {
            method: "$_id",
            count: 1,
            grossAmount: 1,
            refundedAmount: 1,
            netAmount: { $max: [{ $subtract: ["$grossAmount", "$refundedAmount"] }, 0] },
          },
        },
        { $sort: { netAmount: -1 } },
      ]),
      Invoice.aggregate([
        { $match: { hospitalId: hid } },
        {
          $group: {
            _id: "$status",
            count: { $sum: 1 },
            totalAmount: { $sum: "$total" },
            paidAmount: { $sum: "$paidAmount" },
            outstandingBalance: { $sum: "$outstandingBalance" },
          },
        },
      ]),
    ]);

    const statusCountMap = new Map(apptStatusAgg.map((r) => [r._id, r.count]));
    const totalAppointments = apptStatusAgg.reduce((sum, r) => sum + r.count, 0);
    const payTotals = paymentTotalsAgg[0] || { gross: 0, refunded: 0, count: 0 };
    const totalRevenue = Math.max((payTotals.gross || 0) - (payTotals.refunded || 0), 0);

    const invMap = new Map(invoiceStatusAgg.map((r) => [r._id, r]));
    const paidInvoices = invMap.get("PAID")?.count || 0;
    const pendingInvoices =
      (invMap.get("ISSUED")?.count || 0) + (invMap.get("PARTIALLY_PAID")?.count || 0);
    const outstandingBalance =
      (invMap.get("ISSUED")?.outstandingBalance || 0) +
      (invMap.get("PARTIALLY_PAID")?.outstandingBalance || 0);

    res.json({
      success: true,
      data: {
        hospital: hospital || { _id: String(hid) },
        kpis: {
          totalPatients,
          totalAppointments,
          appointmentsToday: apptTodayCount,
          totalRevenue,
          totalGrossCollected: payTotals.gross || 0,
          refundTotals: payTotals.refunded || 0,
          paidInvoices,
          pendingInvoices,
          outstandingBalance,
          bedOccupancyAvailable: false,
          bedOccupancyNotice:
            "Bed and ward occupancy analytics are unavailable because no Bed, Ward, or Admission models exist in MEDCORE HMS.",
        },
        charts: {
          monthlyPatients: fillMonthlySeries(monthKeys, monthlyPatientAgg, (month, r) => ({
            month,
            count: r.count || 0,
          })),
          monthlyAppointments: fillMonthlySeries(monthKeys, monthlyApptAgg, (month, r) => ({
            month,
            total: r.total || 0,
            completed: r.completed || 0,
          })),
          appointmentStatusBreakdown: apptStatusAgg.map((s) => ({
            status: s._id,
            count: s.count,
          })),
          appointmentStatusMap: Object.fromEntries(statusCountMap),
          departmentAppointments: departmentApptAgg.map((d) => ({
            department: d._id.name,
            code: d._id.code,
            count: d.count,
          })),
          doctorWorkload: doctorWorkloadAgg.map((d) => ({
            doctorId: String(d.doctorId),
            name: d.name,
            specialisation: d.specialisation,
            total: d.total,
            completed: d.completed,
          })),
          monthlyRevenue: fillMonthlySeries(monthKeys, monthlyPaymentAgg, (month, r) => ({
            month,
            gross: r.gross || 0,
            refunded: r.refunded || 0,
            net: r.net || 0,
          })),
          paymentMethodBreakdown: paymentMethodAgg.map((m) => ({
            method: m.method,
            count: m.count,
            grossAmount: m.grossAmount,
            refundedAmount: m.refundedAmount,
            netAmount: m.netAmount,
          })),
        },
        invoiceSummary: {
          paidInvoices,
          pendingInvoices,
          outstandingBalance,
          byStatus: invoiceStatusAgg.map((r) => ({
            status: r._id,
            count: r.count,
            totalAmount: r.totalAmount,
            paidAmount: r.paidAmount,
            outstandingBalance: r.outstandingBalance,
          })),
        },
      },
    });
  } catch (error) {
    next(error);
  }
};

export const getAccountantAnalytics = async (req, res, next) => {
  try {
    const hid = resolveScopedHospitalId(req);
    const { rangeStart, rangeEnd, monthKeys } = parseDateRange(req.query);

    const [
      invoiceSummaryAgg,
      invoiceStatusAgg,
      monthlyInvoiceAgg,
      paymentTotalsAgg,
      paymentStatusAgg,
      paymentMethodAgg,
      monthlyRevenueAgg,
    ] = await Promise.all([
      Invoice.aggregate([
        { $match: { hospitalId: hid, status: { $ne: "CANCELLED" } } },
        {
          $group: {
            _id: null,
            totalBilledAmount: { $sum: "$total" },
            invoiceCount: { $sum: 1 },
          },
        },
      ]),
      Invoice.aggregate([
        { $match: { hospitalId: hid } },
        {
          $group: {
            _id: "$status",
            count: { $sum: 1 },
            totalAmount: { $sum: "$total" },
            paidAmount: { $sum: "$paidAmount" },
            outstandingBalance: { $sum: "$outstandingBalance" },
          },
        },
      ]),
      Invoice.aggregate([
        {
          $match: {
            hospitalId: hid,
            status: { $ne: "CANCELLED" },
            createdAt: { $gte: rangeStart, $lt: rangeEnd },
          },
        },
        {
          $group: {
            _id: monthGroupExpr("$createdAt"),
            count: { $sum: 1 },
            billedAmount: { $sum: "$total" },
          },
        },
        { $sort: { _id: 1 } },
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
            status: 1,
            amount: 1,
            refunded: { $ifNull: [{ $sum: "$refunds.amount" }, 0] },
          },
        },
        {
          $group: {
            _id: "$status",
            count: { $sum: 1 },
            grossAmount: { $sum: "$amount" },
            refundedAmount: { $sum: "$refunded" },
          },
        },
        {
          $project: {
            status: "$_id",
            count: 1,
            grossAmount: 1,
            refundedAmount: 1,
            netAmount: { $max: [{ $subtract: ["$grossAmount", "$refundedAmount"] }, 0] },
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
        {
          $project: {
            method: "$_id",
            count: 1,
            grossAmount: 1,
            refundedAmount: 1,
            netAmount: { $max: [{ $subtract: ["$grossAmount", "$refundedAmount"] }, 0] },
          },
        },
        { $sort: { netAmount: -1 } },
      ]),
      Payment.aggregate([
        { $match: { hospitalId: hid, createdAt: { $gte: rangeStart, $lt: rangeEnd } } },
        {
          $project: {
            createdAt: 1,
            amount: 1,
            refunded: { $ifNull: [{ $sum: "$refunds.amount" }, 0] },
          },
        },
        {
          $group: {
            _id: monthGroupExpr("$createdAt"),
            gross: { $sum: "$amount" },
            refunded: { $sum: "$refunded" },
          },
        },
        {
          $project: {
            gross: 1,
            refunded: 1,
            net: { $max: [{ $subtract: ["$gross", "$refunded"] }, 0] },
          },
        },
        { $sort: { _id: 1 } },
      ]),
    ]);

    const invTotals = invoiceSummaryAgg[0] || { totalBilledAmount: 0, invoiceCount: 0 };
    const invByStatus = new Map(invoiceStatusAgg.map((r) => [r._id, r]));
    const outstandingBalances =
      (invByStatus.get("ISSUED")?.outstandingBalance || 0) +
      (invByStatus.get("PARTIALLY_PAID")?.outstandingBalance || 0);

    const payTotals = paymentTotalsAgg[0] || { gross: 0, refunded: 0, count: 0 };
    const totalCollectedRevenue = Math.max((payTotals.gross || 0) - (payTotals.refunded || 0), 0);

    res.json({
      success: true,
      data: {
        summary: {
          totalBilledAmount: invTotals.totalBilledAmount || 0,
          invoiceCount: invTotals.invoiceCount || 0,
          totalGrossCollected: payTotals.gross || 0,
          refundTotals: payTotals.refunded || 0,
          totalCollectedRevenue,
          outstandingBalances,
          paymentCount: payTotals.count || 0,
          departmentRevenueAvailable: false,
          departmentRevenueNotice:
            "Department-wise revenue attribution is unavailable because Invoice and BillingService records do not store a single departmentId and DoctorProfile.departmentIds is many-to-many.",
        },
        charts: {
          monthlyRevenueTrend: fillMonthlySeries(monthKeys, monthlyRevenueAgg, (month, r) => ({
            month,
            gross: r.gross || 0,
            refunded: r.refunded || 0,
            net: r.net || 0,
          })),
          monthlyInvoiceTrend: fillMonthlySeries(monthKeys, monthlyInvoiceAgg, (month, r) => ({
            month,
            count: r.count || 0,
            billedAmount: r.billedAmount || 0,
          })),
          paymentMethodBreakdown: paymentMethodAgg.map((m) => ({
            method: m.method,
            count: m.count,
            grossAmount: m.grossAmount,
            refundedAmount: m.refundedAmount,
            netAmount: m.netAmount,
          })),
          paymentStatusBreakdown: paymentStatusAgg.map((s) => ({
            status: s.status,
            count: s.count,
            grossAmount: s.grossAmount,
            refundedAmount: s.refundedAmount,
            netAmount: s.netAmount,
          })),
          invoiceStatusBreakdown: invoiceStatusAgg.map((r) => ({
            status: r._id,
            count: r.count,
            totalAmount: r.totalAmount,
            paidAmount: r.paidAmount,
            outstandingBalance: r.outstandingBalance,
          })),
        },
      },
    });
  } catch (error) {
    next(error);
  }
};
