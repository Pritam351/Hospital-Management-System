import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";
import bcrypt from "bcryptjs";
import mongoose from "mongoose";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, "../../.env") });

const [
  { default: app },
  { default: validateEnv },
  { default: Hospital },
  { default: User },
  { default: Patient },
  { default: DoctorProfile },
  { default: DoctorSchedule },
  { default: Department },
  { default: Invoice },
  { default: Payment },
] = await Promise.all([
  import("../../src/app.js"),
  import("../../src/config/env.js"),
  import("../../src/modules/hospitals/hospitalModel.js"),
  import("../../src/modules/users/userModel.js"),
  import("../../src/modules/patients/patientModel.js"),
  import("../../src/modules/doctors/doctorProfileModel.js"),
  import("../../src/modules/schedules/doctorScheduleModel.js"),
  import("../../src/modules/departments/departmentModel.js"),
  import("../../src/modules/billing/invoiceModel.js"),
  import("../../src/modules/billing/paymentModel.js"),
]);

const E2E_DB_NAME = "medcore_hms_e2e_test";
const E2E_PASSWORD = "E2eTestPass#2026!";

export const E2E_IDS = {
  hospitalAId: "650000000000000000000001",
  hospitalBId: "650000000000000000000002",
  patientAId: "650000000000000000000101",
  patientBId: "650000000000000000000102",
};

const assertE2EDatabase = () => {
  const currentName = mongoose.connection?.name;
  const dbName = mongoose.connection?.db?.databaseName;
  if (currentName !== E2E_DB_NAME || (dbName && dbName !== E2E_DB_NAME)) {
    throw new Error(
      `SAFETY ABORT: Refusing to operate on non-E2E database (connection="${currentName}", db="${dbName}")`
    );
  }
};

const seedE2EData = async () => {
  assertE2EDatabase();
  await mongoose.connection.dropDatabase();

  const [hospitalA, hospitalB] = await Hospital.create([
    {
      _id: new mongoose.Types.ObjectId(E2E_IDS.hospitalAId),
      name: "MedCore E2E Hospital A",
      code: "E2EH01",
      email: "contact@e2eh01.medcore.test",
      phone: "9000000001",
      status: "VERIFIED",
      isActive: true,
      address: { city: "Kolkata", state: "West Bengal", country: "India" },
    },
    {
      _id: new mongoose.Types.ObjectId(E2E_IDS.hospitalBId),
      name: "MedCore E2E Hospital B",
      code: "E2EH02",
      email: "contact@e2eh02.medcore.test",
      phone: "9000000009",
      status: "VERIFIED",
      isActive: true,
      address: { city: "Mumbai", state: "Maharashtra", country: "India" },
    },
  ]);

  const passwordHash = await bcrypt.hash(E2E_PASSWORD, 10);

  await User.create({
    hospitalId: null,
    name: "E2E Super Admin",
    email: "e2e.superadmin@medcore.test",
    password: passwordHash,
    phone: "9000000000",
    role: "SUPER_ADMIN",
    isActive: true,
    isEmailVerified: true,
  });

  const staffRoles = [
    {
      role: "HOSPITAL_ADMIN",
      name: "E2E Hospital Admin",
      email: "e2e.admin@medcore.test",
      phone: "9000000002",
    },
    {
      role: "DOCTOR",
      name: "Dr. E2E Physician",
      email: "e2e.doctor@medcore.test",
      phone: "9000000004",
    },
    { role: "NURSE", name: "E2E Nurse", email: "e2e.nurse@medcore.test", phone: "9000000005" },
    {
      role: "RECEPTIONIST",
      name: "E2E Receptionist",
      email: "e2e.reception@medcore.test",
      phone: "9000000006",
    },
    {
      role: "LAB_TECHNICIAN",
      name: "E2E Lab Tech",
      email: "e2e.lab@medcore.test",
      phone: "9000000007",
    },
    {
      role: "PHARMACIST",
      name: "E2E Pharmacist",
      email: "e2e.pharmacist@medcore.test",
      phone: "9000000008",
    },
    {
      role: "ACCOUNTANT",
      name: "E2E Accountant",
      email: "e2e.accountant@medcore.test",
      phone: "9000000010",
    },
  ];

  const createdStaff = await User.create(
    staffRoles.map((u) => ({
      hospitalId: hospitalA._id,
      name: u.name,
      email: u.email,
      password: passwordHash,
      phone: u.phone,
      role: u.role,
      isActive: true,
      isEmailVerified: true,
    }))
  );

  const deptA = await Department.create({
    hospitalId: hospitalA._id,
    name: "General Medicine",
    code: "GMED",
    isActive: true,
  });

  const doctorUser = createdStaff.find((u) => u.role === "DOCTOR");
  const doctorProfile = await DoctorProfile.create({
    hospitalId: hospitalA._id,
    userId: doctorUser._id,
    registrationNumber: "WBMC-E2E-1001",
    specialisation: "General Medicine",
    departmentIds: [deptA._id],
    approvalStatus: "APPROVED",
    isActive: true,
  });

  await DoctorSchedule.create({
    hospitalId: hospitalA._id,
    doctorId: doctorProfile._id,
    isActive: true,
    weekly: [0, 1, 2, 3, 4, 5, 6].map((day) => ({
      day,
      start: "09:00",
      end: "21:00",
      slotDuration: 20,
      breaks: [],
    })),
  });

  const patientUser = await User.create({
    hospitalId: hospitalA._id,
    name: "E2E Patient User",
    email: "e2e.patient@medcore.test",
    password: passwordHash,
    phone: "9000000003",
    role: "PATIENT",
    isActive: true,
    isEmailVerified: true,
  });

  await Patient.create([
    {
      _id: new mongoose.Types.ObjectId(E2E_IDS.patientAId),
      hospitalId: hospitalA._id,
      userId: patientUser._id,
      mrn: "MRN-E2E-0001",
      firstName: "E2E",
      lastName: "PatientA",
      phone: "9000000003",
      email: "e2e.patient@medcore.test",
      gender: "OTHER",
      isActive: true,
    },
    {
      _id: new mongoose.Types.ObjectId(E2E_IDS.patientBId),
      hospitalId: hospitalB._id,
      mrn: "MRN-E2EB-0001",
      firstName: "Isolated",
      lastName: "PatientB",
      phone: "9000000099",
      email: "isolated.patientb@medcore.test",
      gender: "FEMALE",
      isActive: true,
    },
  ]);

  const accountantUser = createdStaff.find((u) => u.role === "ACCOUNTANT");
  const [invA, invB] = await Invoice.create([
    {
      hospitalId: hospitalA._id,
      invoiceNumber: "INV-E2E-A1",
      patientId: new mongoose.Types.ObjectId(E2E_IDS.patientAId),
      items: [{ description: "OPD Consultation", quantity: 1, unitPrice: 1200, lineTotal: 1200 }],
      subtotal: 1200,
      discountTotal: 0,
      taxTotal: 0,
      total: 1200,
      paidAmount: 1000,
      outstandingBalance: 200,
      status: "PARTIALLY_PAID",
    },
    {
      hospitalId: hospitalB._id,
      invoiceNumber: "INV-E2E-B1",
      patientId: new mongoose.Types.ObjectId(E2E_IDS.patientBId),
      items: [
        { description: "Hospital B Isolation", quantity: 1, unitPrice: 9500, lineTotal: 9500 },
      ],
      subtotal: 9500,
      discountTotal: 0,
      taxTotal: 0,
      total: 9500,
      paidAmount: 9500,
      outstandingBalance: 0,
      status: "PAID",
    },
  ]);

  await Payment.create([
    {
      hospitalId: hospitalA._id,
      paymentNumber: "PAY-E2E-A1",
      invoiceId: invA._id,
      patientId: new mongoose.Types.ObjectId(E2E_IDS.patientAId),
      amount: 1200,
      method: "UPI",
      receivedBy: accountantUser._id,
      status: "PARTIALLY_REFUNDED",
      refunds: [{ amount: 200, reason: "E2E partial refund", authorisedBy: accountantUser._id }],
    },
    {
      hospitalId: hospitalB._id,
      paymentNumber: "PAY-E2E-B1",
      invoiceId: invB._id,
      patientId: new mongoose.Types.ObjectId(E2E_IDS.patientBId),
      amount: 9500,
      method: "CARD",
      receivedBy: accountantUser._id,
      status: "COMPLETED",
    },
  ]);
};

let server;

const start = async () => {
  const config = validateEnv();
  await mongoose.connect(config.mongoUri, {
    dbName: E2E_DB_NAME,
    serverSelectionTimeoutMS: 10000,
  });

  assertE2EDatabase();
  await seedE2EData();

  const port = Number(process.env.E2E_PORT || 5055);
  server = app.listen(port, "127.0.0.1", () => {
    console.log(`[E2E] MEDCORE API listening on http://127.0.0.1:${port} (DB: ${E2E_DB_NAME})`);
  });
};

const shutdown = async () => {
  try {
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
    if (mongoose.connection.readyState === 1) {
      assertE2EDatabase();
      await mongoose.connection.dropDatabase();
    }
    await mongoose.disconnect();
  } finally {
    process.exit(0);
  }
};

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);

start().catch((err) => {
  console.error("[E2E] Server startup failed:", err);
  process.exit(1);
});
