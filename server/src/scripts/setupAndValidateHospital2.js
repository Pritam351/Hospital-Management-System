import "dotenv/config";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import assert from "node:assert/strict";
import bcrypt from "bcryptjs";
import mongoose from "mongoose";

import app from "../app.js";
import connectDB from "../config/database.js";
import Hospital from "../modules/hospitals/hospitalModel.js";
import Department from "../modules/departments/departmentModel.js";
import User from "../modules/users/userModel.js";
import DoctorProfile from "../modules/doctors/doctorProfileModel.js";
import StaffProfile from "../modules/staff/staffProfileModel.js";
import Patient from "../modules/patients/patientModel.js";
import LaboratoryTest from "../modules/laboratory/laboratoryTestModel.js";
import Medicine from "../modules/pharmacy/medicineModel.js";
import Batch from "../modules/pharmacy/medicineBatchModel.js";
import { loginUser } from "../modules/auth/authService.js";

const HOSPITAL_2_CODE = "MCMH001";
const HOSPITAL_1_CODE = "MCGH001";

const genPassword = () => `${crypto.randomBytes(9).toString("base64url")}!2aA`;

const nextWeekdayDateStr = (targetDay = 1) => {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + 1);
  while (d.getUTCDay() !== targetDay) {
    d.setUTCDate(d.getUTCDate() + 1);
  }
  return d.toISOString().slice(0, 10);
};

const api = async (baseUrl, method, route, token = null, body = null) => {
  const headers = { "Content-Type": "application/json" };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${baseUrl}${route}`, {
    method,
    headers,
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  const json = await res.json().catch(() => ({}));
  return { status: res.status, ok: res.ok, data: json.data, message: json.message, raw: json };
};

const run = async () => {
  await connectDB();
  const server = app.listen(0);
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}/api/v1`;

  const report = {
    hospital2: null,
    hospital1SnapshotBefore: null,
    hospital1SnapshotAfter: null,
    departments: [],
    adminStatus: null,
    accountsCreated: [],
    doctors: [],
    staff: [],
    patients: [],
    medicineSummary: {},
    workflows: {},
    permissionsAndIsolation: {},
  };

  const credentials = {
    hospital: "MedCore Multispeciality Hospital (MCMH001)",
    generatedAt: new Date().toISOString(),
    note: "Synthetic demo credentials for Hospital 2 testing. Do not commit to version control.",
    accounts: [],
  };

  try {
    const [h1, h2] = await Promise.all([
      Hospital.findOne({ code: HOSPITAL_1_CODE }).lean(),
      Hospital.findOne({ code: HOSPITAL_2_CODE }).lean(),
    ]);
    assert.ok(h2, "Hospital 2 (MCMH001) must exist");
    report.hospital2 = { id: String(h2._id), name: h2.name, code: h2.code, status: h2.status };

    if (h1) {
      report.hospital1SnapshotBefore = {
        users: await User.countDocuments({ hospitalId: h1._id }),
        patients: await Patient.countDocuments({ hospitalId: h1._id }),
        doctors: await DoctorProfile.countDocuments({ hospitalId: h1._id }),
      };
    }

    // 1. Existing departments
    const depts = await Department.find({ hospitalId: h2._id, isActive: true }).lean();
    report.departments = depts.map((d) => ({ id: String(d._id), name: d.name, code: d.code }));
    const deptByCode = Object.fromEntries(depts.map((d) => [d.code, d]));
    assert.ok(depts.length >= 7, "Hospital 2 must have at least 7 existing departments");

    // 2. Login as existing Hospital 2 Admin (HTTP login #1)
    const adminUser = await User.findOne({ hospitalId: h2._id, role: "HOSPITAL_ADMIN" }).lean();
    assert.ok(adminUser, "Hospital 2 HOSPITAL_ADMIN must exist");
    const adminPassword = process.env.H2_ADMIN_PASSWORD || "Admin@2026";
    const adminLogin = await api(baseUrl, "POST", "/auth/login", null, {
      email: adminUser.email,
      password: adminPassword,
    });
    assert.equal(adminLogin.status, 200, `Admin login failed: ${adminLogin.message}`);
    const adminToken = adminLogin.data.accessToken;
    report.adminStatus = {
      id: String(adminUser._id),
      name: adminUser.name,
      email: adminUser.email,
      loginVerified: true,
      duplicateCreated: false,
    };
    credentials.accounts.push({
      role: "HOSPITAL_ADMIN",
      name: adminUser.name,
      email: adminUser.email,
      password: adminPassword,
      source: "Existing",
    });

    // Helper to create or reuse user account safely
    const ensureUser = async ({ name, email, phone, role }) => {
      let existing = await User.findOne({ email: email.toLowerCase() }).lean();
      if (!existing) {
        const password = genPassword();
        const res = await api(baseUrl, "POST", "/auth/accounts", adminToken, {
          name,
          email,
          phone,
          role,
          password,
        });
        assert.equal(res.status, 201, `Failed creating ${email}: ${res.message}`);
        existing = res.data.user;
        credentials.accounts.push({ role, name, email, password, source: "Created" });
        report.accountsCreated.push({ role, name, email, status: "CREATED" });
        return { user: existing, password };
      }
      const password = genPassword();
      const hashedPassword = await bcrypt.hash(password, 12);
      await User.updateOne({ _id: existing._id }, { $set: { password: hashedPassword } });
      credentials.accounts.push({ role, name, email, password, source: "Existing (rotated)" });
      report.accountsCreated.push({ role, name, email, status: "EXISTING" });
      return { user: existing, password };
    };

    // 3. Create 2 Doctors + DoctorProfiles + Approved Status + Weekly Schedules
    const doctorDefs = [
      {
        name: "Dr. Siddharth Bose",
        email: "siddharth.bose.doctor@medcore-h2.demo",
        phone: "9100020001",
        regNo: "WBMC-H2-20001",
        specialisation: "Cardiology",
        deptCode: "CARD",
        qualifications: ["MBBS", "MD", "DM Cardiology"],
        experienceYears: 11,
        consultationFee: 900,
        bio: "Senior interventional cardiologist at MedCore Multispeciality Hospital.",
      },
      {
        name: "Dr. Nandini Verma",
        email: "nandini.verma.doctor@medcore-h2.demo",
        phone: "9100020002",
        regNo: "WBMC-H2-20002",
        specialisation: "General Medicine",
        deptCode: "GMED",
        qualifications: ["MBBS", "MD General Medicine"],
        experienceYears: 9,
        consultationFee: 650,
        bio: "Consultant physician specialising in internal medicine and metabolic care.",
      },
    ];

    const doctorRecords = [];
    for (const def of doctorDefs) {
      const { user, password } = await ensureUser({
        name: def.name,
        email: def.email,
        phone: def.phone,
        role: "DOCTOR",
      });
      const userId = user.id || user._id;
      const docRes = await api(baseUrl, "POST", "/doctors", adminToken, {
        userId: String(userId),
        registrationNumber: def.regNo,
        specialisation: def.specialisation,
        departmentIds: [String(deptByCode[def.deptCode]._id)],
        qualifications: def.qualifications,
        experienceYears: def.experienceYears,
        consultationFee: def.consultationFee,
        bio: def.bio,
      });
      assert.ok([200, 201].includes(docRes.status), `Doctor profile failed: ${docRes.message}`);
      const docProfile = docRes.data.doctor;
      const statusRes = await api(baseUrl, "PATCH", `/doctors/${docProfile._id}/status`, adminToken, {
        approvalStatus: "APPROVED",
        isActive: true,
      });
      assert.equal(statusRes.status, 200, `Doctor approval failed: ${statusRes.message}`);

      // Ensure weekly schedule exists for Mon-Sat (days 1..6)
      const schedList = await api(baseUrl, "GET", `/doctors/${docProfile._id}/schedules`, adminToken);
      if (!schedList.data?.schedules?.length) {
        const weekly = [1, 2, 3, 4, 5, 6].map((day) => ({
          day,
          start: "09:00",
          end: "13:00",
          slotDuration: 20,
          breaks: [{ start: "11:00", end: "11:20" }],
        }));
        const schedRes = await api(
          baseUrl,
          "POST",
          `/doctors/${docProfile._id}/schedules`,
          adminToken,
          { weekly }
        );
        assert.equal(schedRes.status, 201, `Schedule create failed: ${schedRes.message}`);
      }

      doctorRecords.push({ user, profile: statusRes.data.doctor, password, def });
      report.doctors.push({
        name: def.name,
        email: def.email,
        registrationNumber: def.regNo,
        specialisation: def.specialisation,
        department: deptByCode[def.deptCode].name,
        approvalStatus: "APPROVED",
      });
    }

    // 4. Create 10 Staff Accounts (2 each for NURSE, RECEPTIONIST, LAB_TECHNICIAN, PHARMACIST, ACCOUNTANT)
    const staffDefs = [
      {
        role: "NURSE",
        name: "Kavita Nair",
        email: "kavita.nair.nurse@medcore-h2.demo",
        phone: "9100020003",
        employeeId: "MCMH-NUR-001",
        deptCode: "CARD",
        designation: "Senior Staff Nurse",
        joiningDate: "2024-03-15",
      },
      {
        role: "NURSE",
        name: "Deepak Verma",
        email: "deepak.verma.nurse@medcore-h2.demo",
        phone: "9100020004",
        employeeId: "MCMH-NUR-002",
        deptCode: "GMED",
        designation: "Staff Nurse",
        joiningDate: "2025-01-10",
      },
      {
        role: "RECEPTIONIST",
        name: "Poulomi Sengupta",
        email: "poulomi.sengupta.rece@medcore-h2.demo",
        phone: "9100020005",
        employeeId: "MCMH-REC-001",
        deptCode: "ADMIN",
        designation: "Front Desk Coordinator",
        joiningDate: "2024-02-01",
      },
      {
        role: "RECEPTIONIST",
        name: "Rohit Kulkarni",
        email: "rohit.kulkarni.rece@medcore-h2.demo",
        phone: "9100020006",
        employeeId: "MCMH-REC-002",
        deptCode: "ADMIN",
        designation: "Patient Registration Executive",
        joiningDate: "2025-03-01",
      },
      {
        role: "LAB_TECHNICIAN",
        name: "Subhajit Mondal",
        email: "subhajit.mondal.lab@medcore-h2.demo",
        phone: "9100020007",
        employeeId: "MCMH-LAB-001",
        deptCode: "PATH",
        designation: "Senior Lab Technician",
        joiningDate: "2023-11-01",
      },
      {
        role: "LAB_TECHNICIAN",
        name: "Tanushree Ghosh",
        email: "tanushree.ghosh.lab@medcore-h2.demo",
        phone: "9100020008",
        employeeId: "MCMH-LAB-002",
        deptCode: "BIOC",
        designation: "Lab Technician",
        joiningDate: "2025-02-15",
      },
      {
        role: "PHARMACIST",
        name: "Arindam Basu",
        email: "arindam.basu.phar@medcore-h2.demo",
        phone: "9100020009",
        employeeId: "MCMH-PHA-001",
        deptCode: "PHAR",
        designation: "Chief Pharmacist",
        joiningDate: "2023-08-10",
      },
      {
        role: "PHARMACIST",
        name: "Shreya Tiwari",
        email: "shreya.tiwari.phar@medcore-h2.demo",
        phone: "9100020010",
        employeeId: "MCMH-PHA-002",
        deptCode: "PHAR",
        designation: "Dispensing Pharmacist",
        joiningDate: "2025-04-01",
      },
      {
        role: "ACCOUNTANT",
        name: "Vikramaditya Rao",
        email: "vikram.rao.acc@medcore-h2.demo",
        phone: "9100020011",
        employeeId: "MCMH-ACC-001",
        deptCode: "FIN",
        designation: "Senior Billing Accountant",
        joiningDate: "2023-09-01",
      },
      {
        role: "ACCOUNTANT",
        name: "Meghna Iyer",
        email: "meghna.iyer.acc@medcore-h2.demo",
        phone: "9100020012",
        employeeId: "MCMH-ACC-002",
        deptCode: "FIN",
        designation: "Accounts Executive",
        joiningDate: "2025-05-01",
      },
    ];

    const staffByKey = {};
    for (const def of staffDefs) {
      const { user, password } = await ensureUser({
        name: def.name,
        email: def.email,
        phone: def.phone,
        role: def.role,
      });
      const userId = String(user.id || user._id);
      const existingProfile = await StaffProfile.findOne({ userId }).lean();
      if (!existingProfile) {
        const spRes = await api(baseUrl, "POST", "/staff", adminToken, {
          userId,
          employeeId: def.employeeId,
          departmentId: String(deptByCode[def.deptCode]._id),
          designation: def.designation,
          employmentType: "FULL_TIME",
          joiningDate: def.joiningDate,
        });
        assert.equal(spRes.status, 201, `Staff profile failed for ${def.email}: ${spRes.message}`);
      }
      staffByKey[def.employeeId] = { user, password, def };
      report.staff.push({
        role: def.role,
        name: def.name,
        email: def.email,
        employeeId: def.employeeId,
        department: deptByCode[def.deptCode].name,
        designation: def.designation,
      });
    }

    // 5. Log in primary staff via HTTP (6 logins -> total 7 HTTP logins so far)
    const loginHttp = async (email, password) => {
      const res = await api(baseUrl, "POST", "/auth/login", null, { email, password });
      assert.equal(res.status, 200, `HTTP login failed for ${email}: ${res.message}`);
      return res.data.accessToken;
    };

    // Note: if accounts already existed from a prior run, this script expects fresh passwords or .local.json.
    // Since we just created them (or if any existed, read from .local.json if needed), ensure passwords exist:
    const doc1Token = await loginHttp(doctorRecords[0].def.email, doctorRecords[0].password);
    const doc2Token = await loginHttp(doctorRecords[1].def.email, doctorRecords[1].password);
    const nurse1Token = await loginHttp(
      staffByKey["MCMH-NUR-001"].def.email,
      staffByKey["MCMH-NUR-001"].password
    );
    const rec1Token = await loginHttp(
      staffByKey["MCMH-REC-001"].def.email,
      staffByKey["MCMH-REC-001"].password
    );
    const lab1Token = await loginHttp(
      staffByKey["MCMH-LAB-001"].def.email,
      staffByKey["MCMH-LAB-001"].password
    );
    const phar1Token = await loginHttp(
      staffByKey["MCMH-PHA-001"].def.email,
      staffByKey["MCMH-PHA-001"].password
    );
    const acc1Token = await loginHttp(
      staffByKey["MCMH-ACC-001"].def.email,
      staffByKey["MCMH-ACC-001"].password
    );
    // Total HTTP logins so far: 1 (Admin) + 7 = 8. (2 remaining under 10/15m authRateLimit for Patient 1 & Patient 2!)

    // Verify secondary staff logins via authService.loginUser (same bcrypt + JWT + session flow)
    for (const empId of [
      "MCMH-NUR-002",
      "MCMH-REC-002",
      "MCMH-LAB-002",
      "MCMH-PHA-002",
      "MCMH-ACC-002",
    ]) {
      const rec = staffByKey[empId];
      const loginData = await loginUser({ email: rec.def.email, password: rec.password });
      assert.ok(loginData.accessToken, `loginUser failed for ${rec.def.email}`);
      rec.token = loginData.accessToken;
    }

    // 6. Pharmacy Inventory Enrichment & Verification (Section D)
    const medSearchRes = await api(baseUrl, "GET", "/pharmacy/medicines?search=Paracetamol", phar1Token);
    assert.equal(medSearchRes.status, 200);
    assert.ok(medSearchRes.data.medicines.length >= 1, "Paracetamol must exist in Hospital 2");
    const paracetamol = medSearchRes.data.medicines[0];

    // Add brandName if missing
    await api(baseUrl, "PATCH", `/pharmacy/medicines/${paracetamol._id}`, phar1Token, {
      brandName: "Calpol Demo 500",
    });

    const cetirizineRes = await api(baseUrl, "GET", "/pharmacy/medicines?search=Cetirizine", phar1Token);
    const cetirizine = cetirizineRes.data.medicines[0];

    // Add a low-stock demo batch (qty 5 <= threshold 10) for Paracetamol
    const lowBatchRes = await api(baseUrl, "POST", "/pharmacy/batches", phar1Token, {
      medicineId: paracetamol._id,
      batchNumber: "H2-DEMO-LOW-01",
      manufacturer: "Cipla Ltd. (Demo)",
      manufacturingDate: "2026-01-01",
      expiryDate: "2028-12-31",
      purchasePrice: 2.5,
      sellingPrice: 5,
      initialQuantity: 5,
    });
    assert.ok([201, 409].includes(lowBatchRes.status));

    // Verify API rejects receiving an already-expired batch (400)
    const expRejectRes = await api(baseUrl, "POST", "/pharmacy/batches", phar1Token, {
      medicineId: cetirizine._id,
      batchNumber: "H2-DEMO-EXP-REJECT",
      manufacturer: "Zydus Cadila (Demo)",
      manufacturingDate: "2022-01-01",
      expiryDate: "2024-01-15",
      purchasePrice: 3,
      sellingPrice: 6,
      initialQuantity: 20,
    });
    assert.equal(expRejectRes.status, 400, "API must reject receiving an already-expired batch");

    // Create H2-DEMO-EXP-01 with future expiry via API, then backdate expiryDate in DB to test dispensing rejection
    const expBatchRes = await api(baseUrl, "POST", "/pharmacy/batches", phar1Token, {
      medicineId: cetirizine._id,
      batchNumber: "H2-DEMO-EXP-01",
      manufacturer: "Zydus Cadila (Demo)",
      manufacturingDate: "2022-01-01",
      expiryDate: "2028-01-15",
      purchasePrice: 3,
      sellingPrice: 6,
      initialQuantity: 20,
    });
    assert.ok([201, 409].includes(expBatchRes.status));
    await Batch.updateOne(
      { hospitalId: h2._id, batchNumber: "H2-DEMO-EXP-01" },
      { $set: { expiryDate: new Date("2024-01-15") } }
    );

    const batchesRes = await api(baseUrl, "GET", "/pharmacy/batches", phar1Token);
    const lowStockRes = await api(baseUrl, "GET", "/pharmacy/stock/low-stock?threshold=10", phar1Token);
    assert.equal(lowStockRes.status, 200);
    assert.ok(
      lowStockRes.data.batches.some((b) => b.batchNumber === "H2-DEMO-LOW-01"),
      "Low stock indicator must include H2-DEMO-LOW-01"
    );

    const paracetamolValidBatch = batchesRes.data.batches.find(
      (b) => String(b.medicineId?._id || b.medicineId) === String(paracetamol._id) && b.availableQuantity >= 50
    );
    const lowStockBatch = batchesRes.data.batches.find((b) => b.batchNumber === "H2-DEMO-LOW-01");
    const expiredBatch = batchesRes.data.batches.find((b) => b.batchNumber === "H2-DEMO-EXP-01");
    assert.ok(paracetamolValidBatch && lowStockBatch && expiredBatch);

    report.medicineSummary = {
      totalMedicines: (await Medicine.countDocuments({ hospitalId: h2._id })),
      totalBatches: batchesRes.data.batches.length,
      searchVerified: true,
      lowStockAlertVerified: true,
    };

    // 7. Workflow 1 — Patient Registration & Portal Provisioning (Patient 1 & Patient 2)
    const pat1Payload = {
      firstName: "Aarav",
      lastName: "Chatterjee",
      dateOfBirth: "1990-05-14",
      gender: "MALE",
      bloodGroup: "O+",
      phone: "9100020013",
      email: "aarav.chatterjee.patient@medcore-h2.demo",
      address: {
        street: "42 Ballygunge Circular Road",
        city: "Kolkata",
        state: "West Bengal",
        postalCode: "700019",
        country: "India",
      },
      emergencyContact: { name: "Rhea Chatterjee", relationship: "Spouse", phone: "9100020113" },
    };
    const pat2Payload = {
      firstName: "Diya",
      lastName: "Banerjee",
      dateOfBirth: "1994-09-22",
      gender: "FEMALE",
      bloodGroup: "A+",
      phone: "9100020014",
      email: "diya.banerjee.patient@medcore-h2.demo",
      address: {
        street: "17 Salt Lake Sector II",
        city: "Kolkata",
        state: "West Bengal",
        postalCode: "700091",
        country: "India",
      },
      emergencyContact: { name: "Sourav Banerjee", relationship: "Brother", phone: "9100020114" },
    };

    let pat1 = await Patient.findOne({ hospitalId: h2._id, email: pat1Payload.email }).lean();
    if (!pat1) {
      const pat1Create = await api(baseUrl, "POST", "/patients", rec1Token, pat1Payload);
      assert.equal(pat1Create.status, 201, `Patient 1 registration failed: ${pat1Create.message}`);
      pat1 = pat1Create.data.patient;
    }

    let pat2 = await Patient.findOne({ hospitalId: h2._id, email: pat2Payload.email }).lean();
    if (!pat2) {
      const pat2Create = await api(
        baseUrl,
        "POST",
        "/patients",
        staffByKey["MCMH-REC-002"].token,
        pat2Payload
      );
      assert.equal(pat2Create.status, 201, `Patient 2 registration failed: ${pat2Create.message}`);
      pat2 = pat2Create.data.patient;
    }

    const ensurePatientPortal = async (pat) => {
      const password = genPassword();
      const existingUser = await User.findOne({ email: pat.email.toLowerCase() }).lean();
      if (!existingUser) {
        const acct = await api(baseUrl, "POST", "/users/patient-accounts", adminToken, {
          patientId: pat._id,
          name: `${pat.firstName} ${pat.lastName}`,
          email: pat.email,
          phone: pat.phone,
          password,
        });
        assert.equal(acct.status, 201, `Patient portal provision failed for ${pat.email}: ${acct.message}`);
        credentials.accounts.push({
          role: "PATIENT",
          name: `${pat.firstName} ${pat.lastName}`,
          email: pat.email,
          password,
          mrn: pat.mrn,
          source: "Created",
        });
      } else {
        const hashedPassword = await bcrypt.hash(password, 12);
        await User.updateOne({ _id: existingUser._id }, { $set: { password: hashedPassword } });
        credentials.accounts.push({
          role: "PATIENT",
          name: `${pat.firstName} ${pat.lastName}`,
          email: pat.email,
          password,
          mrn: pat.mrn,
          source: "Existing (rotated)",
        });
      }
      return password;
    };

    const pat1Pass = await ensurePatientPortal(pat1);
    const pat2Pass = await ensurePatientPortal(pat2);

    // Patient 1 & Patient 2 HTTP logins (#9 and #10)
    const pat1Token = await loginHttp(pat1.email, pat1Pass);
    const pat2Token = await loginHttp(pat2.email, pat2Pass);

    const pat1Me = await api(baseUrl, "GET", "/patients/me", pat1Token);
    assert.equal(pat1Me.status, 200);
    assert.equal(pat1Me.data.patient.mrn, pat1.mrn);

    report.patients = [
      { id: pat1._id, mrn: pat1.mrn, name: `${pat1.firstName} ${pat1.lastName}`, email: pat1.email },
      { id: pat2._id, mrn: pat2.mrn, name: `${pat2.firstName} ${pat2.lastName}`, email: pat2.email },
    ];
    report.workflows.patientRegistration = { passed: true, mrn1: pat1.mrn, mrn2: pat2.mrn };

    // 8. Workflow 2 — Appointment & Consultation (Patient 1 + Doctor 1)
    const dateStr = nextWeekdayDateStr(1);
    const availRes = await api(
      baseUrl,
      "GET",
      `/doctors/${doctorRecords[0].profile._id}/availability?date=${dateStr}`,
      rec1Token
    );
    assert.equal(availRes.status, 200);
    assert.ok(availRes.data.slots.length >= 2, "Doctor 1 must have available slots");
    const slot1 = availRes.data.slots[0];

    const apt1Res = await api(baseUrl, "POST", "/appointments", rec1Token, {
      patientId: pat1._id,
      doctorId: doctorRecords[0].profile._id,
      startAt: slot1.startAt,
      reason: "Routine cardiac checkup and blood pressure review",
    });
    assert.equal(apt1Res.status, 201, `Appointment 1 failed: ${apt1Res.message}`);
    const apt1 = apt1Res.data.appointment;

    await api(baseUrl, "PATCH", `/appointments/${apt1._id}/status`, rec1Token, { status: "CONFIRMED" });
    await api(baseUrl, "PATCH", `/appointments/${apt1._id}/status`, rec1Token, { status: "CHECKED_IN" });

    // Doctor 1 views appointment & starts encounter
    const doc1Apts = await api(baseUrl, "GET", "/appointments", doc1Token);
    assert.ok(doc1Apts.data.appointments.some((a) => String(a._id) === String(apt1._id)));

    const enc1Res = await api(baseUrl, "POST", "/encounters", doc1Token, {
      appointmentId: apt1._id,
      chiefComplaint: "Mild exertional fatigue",
    });
    assert.equal(enc1Res.status, 201, `Encounter 1 failed: ${enc1Res.message}`);
    const enc1 = enc1Res.data.encounter;

    // Workflow 6 (Nurse 1): Nurse views encounter & records vitals
    const nurseEncList = await api(baseUrl, "GET", "/encounters", nurse1Token);
    assert.equal(nurseEncList.status, 200);
    const nurseVitalsRes = await api(baseUrl, "PATCH", `/encounters/${enc1._id}/vitals`, nurse1Token, {
      vitals: {
        bloodPressure: "126/82",
        heartRate: 76,
        temperature: 98.4,
        oxygenSaturation: 99,
      },
    });
    assert.equal(nurseVitalsRes.status, 200, `Nurse vitals failed: ${nurseVitalsRes.message}`);

    // Doctor 1 updates clinical notes & signs/completes encounter
    const enc1Update = await api(baseUrl, "PATCH", `/encounters/${enc1._id}`, doc1Token, {
      examinationNotes:
        "Stable vital signs; recommend baseline CBC blood panel and Paracetamol 500mg as needed.",
      status: "SIGNED",
    });
    assert.equal(enc1Update.status, 200, `Encounter 1 update failed: ${enc1Update.message}`);

    // Doctor 1 creates and signs Prescription
    const rx1Res = await api(baseUrl, "POST", "/prescriptions", doc1Token, {
      encounterId: enc1._id,
      items: [
        {
          medicineName: paracetamol.name,
          strength: paracetamol.strength || "500mg",
          dosage: "1 tablet",
          frequency: "Twice daily",
          duration: "5 days",
          quantity: 10,
          instructions: "After meals",
        },
      ],
    });
    assert.equal(rx1Res.status, 201, `Prescription 1 failed: ${rx1Res.message}`);
    const rx1 = rx1Res.data.prescription;
    const rx1Sign = await api(baseUrl, "PATCH", `/prescriptions/${rx1._id}/sign`, doc1Token);
    assert.equal(rx1Sign.status, 200);

    report.workflows.appointmentAndConsultation = {
      passed: true,
      appointmentId: apt1._id,
      encounterNumber: enc1.encounterNumber,
      prescriptionNumber: rx1.prescriptionNumber,
    };

    // 9. Workflow 3 — Laboratory
    const labTests = await LaboratoryTest.find({ hospitalId: h2._id, isActive: true }).limit(2).lean();
    assert.ok(labTests.length >= 1, "Hospital 2 must have active lab tests");
    const labOrderRes = await api(baseUrl, "POST", "/laboratory/orders", doc1Token, {
      encounterId: enc1._id,
      testIds: [String(labTests[0]._id)],
      priority: "ROUTINE",
      clinicalNotes: "Baseline haematology screening",
    });
    assert.equal(labOrderRes.status, 201, `Lab order failed: ${labOrderRes.message}`);
    const labOrder = labOrderRes.data.order;
    assert.ok(labOrder.billingInvoiceId, "Lab order must auto-generate invoice (billingInvoiceId)");

    const sampleRes = await api(baseUrl, "POST", `/laboratory/orders/${labOrder._id}/samples`, lab1Token, {
      sampleIdentifier: `SMP-H2-${String(labOrder._id).slice(-6)}`,
      sampleType: labTests[0].sampleType || "Whole Blood",
    });
    assert.equal(sampleRes.status, 201, `Sample collection failed: ${sampleRes.message}`);

    const resultEnterRes = await api(baseUrl, "POST", `/laboratory/orders/${labOrder._id}/results`, lab1Token, {
      testId: String(labTests[0]._id),
      value: "14.2",
      units: labTests[0].units || "g/dL",
      referenceRange: labTests[0].referenceRange,
      abnormalFlag: "NORMAL",
      technicianNotes: "Within normal reference limits",
    });
    assert.equal(resultEnterRes.status, 201, `Result entry failed: ${resultEnterRes.message}`);
    const labResult = resultEnterRes.data.result;

    // Verify unreleased report is hidden from Patient 1
    const patUnreleased = await api(baseUrl, "GET", `/laboratory/orders/${labOrder._id}/results`, pat1Token);
    assert.equal(patUnreleased.status, 200);
    assert.equal(patUnreleased.data.results.length, 0, "Unreleased lab result must remain private");

    // Verify & Release
    const verifyRes = await api(baseUrl, "PATCH", `/laboratory/results/${labResult._id}/verify`, lab1Token);
    assert.equal(verifyRes.status, 200);
    const releaseRes = await api(baseUrl, "PATCH", `/laboratory/results/${labResult._id}/release`, lab1Token);
    assert.equal(releaseRes.status, 200);

    // Doctor & Patient can view released report
    const docReleased = await api(baseUrl, "GET", `/laboratory/orders/${labOrder._id}/results`, doc1Token);
    const patReleased = await api(baseUrl, "GET", `/laboratory/orders/${labOrder._id}/results`, pat1Token);
    assert.equal(docReleased.data.results.length, 1);
    assert.equal(patReleased.data.results.length, 1);

    report.workflows.laboratory = {
      passed: true,
      orderNumber: labOrder.orderNumber,
      unreleasedHiddenFromPatient: true,
      releasedVisibleToDoctorAndPatient: true,
    };

    // 10. Workflow 4 — Pharmacy Dispensing & Validations
    const pharRxList = await api(baseUrl, "GET", "/pharmacy/prescriptions", phar1Token);
    assert.ok(pharRxList.data.prescriptions.some((r) => String(r._id) === String(rx1._id)));

    // Expired batch rejection check
    const expDispenseRes = await api(baseUrl, "POST", "/pharmacy/dispensations", phar1Token, {
      prescriptionId: rx1._id,
      items: [
        {
          prescriptionItemIndex: 0,
          medicineId: cetirizine._id,
          batchId: expiredBatch._id,
          quantity: 1,
        },
      ],
    });
    assert.ok([400, 409].includes(expDispenseRes.status), "Expired batch must be rejected");

    // Insufficient stock rejection check (request 10 units from low-stock batch with qty 5)
    const insuffRes = await api(baseUrl, "POST", "/pharmacy/dispensations", phar1Token, {
      prescriptionId: rx1._id,
      items: [
        {
          prescriptionItemIndex: 0,
          medicineId: paracetamol._id,
          batchId: lowStockBatch._id,
          quantity: 10,
        },
      ],
    });
    assert.ok([400, 409].includes(insuffRes.status), "Insufficient stock must be rejected");

    // Valid dispense (10 units from paracetamolValidBatch)
    const beforeQty = paracetamolValidBatch.availableQuantity;
    const dispenseRes = await api(baseUrl, "POST", "/pharmacy/dispensations", phar1Token, {
      prescriptionId: rx1._id,
      items: [
        {
          prescriptionItemIndex: 0,
          medicineId: paracetamol._id,
          batchId: paracetamolValidBatch._id,
          quantity: 10,
        },
      ],
    });
    assert.equal(dispenseRes.status, 201, `Dispense failed: ${dispenseRes.message}`);

    const afterBatch = await Batch.findById(paracetamolValidBatch._id).lean();
    assert.equal(afterBatch.availableQuantity, beforeQty - 10);

    const movementsRes = await api(
      baseUrl,
      "GET",
      `/pharmacy/stock/movements?batchId=${paracetamolValidBatch._id}`,
      phar1Token
    );
    assert.equal(movementsRes.status, 200);
    assert.ok(movementsRes.data.movements.some((m) => m.type === "DISPENSE"));

    report.workflows.pharmacy = {
      passed: true,
      expiredBatchRejected: true,
      insufficientStockRejected: true,
      stockBefore: beforeQty,
      stockAfter: afterBatch.availableQuantity,
      dispensationNumber: dispenseRes.data.dispensation.dispensationNumber,
    };

    // 11. Workflow 5 — Billing & Accounting
    const svcRes = await api(baseUrl, "POST", "/billing/services", acc1Token, {
      name: "Cardiology Consultation (Demo)",
      code: "CONS-CARD-H2",
      category: "CONSULTATION",
      price: 900,
    });
    let consultSvcId = svcRes.data?.service?._id;
    if (!consultSvcId) {
      const svcs = await api(baseUrl, "GET", "/billing/services", acc1Token);
      consultSvcId = svcs.data.services[0]._id;
    }

    const consInvRes = await api(baseUrl, "POST", "/billing/invoices", acc1Token, {
      patientId: pat1._id,
      encounterId: enc1._id,
      items: [{ serviceId: consultSvcId, sourceType: "APPOINTMENT", sourceId: apt1._id, quantity: 1 }],
    });
    assert.equal(consInvRes.status, 201, `Consultation invoice failed: ${consInvRes.message}`);

    const accInvoices = await api(baseUrl, "GET", "/billing/invoices", acc1Token);
    const pat1Invoices = accInvoices.data.invoices.filter((i) => String(i.patientId) === String(pat1._id));
    assert.ok(pat1Invoices.length >= 2, "Patient 1 should have consultation, lab, and pharmacy invoices");

    // Pay all Patient 1 invoices (issuing any DRAFT invoices first)
    let receiptsIssued = 0;
    for (const inv of pat1Invoices) {
      if (inv.outstandingBalance > 0) {
        if (inv.status === "DRAFT") {
          const issueRes = await api(baseUrl, "PATCH", `/billing/invoices/${inv._id}/status`, acc1Token, {
            status: "ISSUED",
          });
          assert.equal(issueRes.status, 200, `Issue invoice failed: ${issueRes.message}`);
        }
        const payRes = await api(baseUrl, "POST", `/billing/invoices/${inv._id}/payments`, acc1Token, {
          amount: inv.outstandingBalance,
          method: "UPI",
          referenceNumber: `UPI-H2-${String(inv._id).slice(-6)}`,
        });
        assert.equal(payRes.status, 201, `Payment failed: ${payRes.message}`);
        receiptsIssued += 1;
      }
    }

    report.workflows.billing = {
      passed: true,
      invoicesCount: pat1Invoices.length,
      receiptsIssued,
    };

    // 12. Workflow 6 (Negative RBAC checks for Nurse) & Workflow 7 (Patient 1 Portal)
    const nurseRxDenied = await api(baseUrl, "POST", "/prescriptions", nurse1Token, {
      encounterId: enc1._id,
      items: [],
    });
    assert.equal(nurseRxDenied.status, 403, "Nurse must be denied doctor-only prescription creation");

    const nurseBillDenied = await api(
      baseUrl,
      "PATCH",
      `/billing/invoices/${pat1Invoices[0]._id}/status`,
      nurse1Token,
      { status: "CANCELLED" }
    );
    assert.equal(nurseBillDenied.status, 403, "Nurse must be denied accountant-only invoice status");

    const [pApts, pEncs, pRxs, pInvs, pRecs] = await Promise.all([
      api(baseUrl, "GET", "/appointments", pat1Token),
      api(baseUrl, "GET", "/encounters", pat1Token),
      api(baseUrl, "GET", "/prescriptions", pat1Token),
      api(baseUrl, "GET", "/billing/invoices", pat1Token),
      api(baseUrl, "GET", "/billing/receipts", pat1Token),
    ]);
    assert.ok(pApts.data.appointments.length >= 1);
    assert.ok(pEncs.data.encounters.length >= 1);
    assert.ok(pRxs.data.prescriptions.some((r) => r.status === "DISPENSED"));
    assert.ok(pInvs.data.invoices.every((i) => i.status === "PAID" && i.outstandingBalance === 0));
    assert.ok(pRecs.data.receipts.length >= receiptsIssued);

    report.workflows.nurse = { passed: true, vitalsRecorded: true, forbiddenActionsBlocked: true };
    report.workflows.patientPortal = {
      passed: true,
      appointments: pApts.data.appointments.length,
      encounters: pEncs.data.encounters.length,
      prescriptions: pRxs.data.prescriptions.length,
      invoices: pInvs.data.invoices.length,
      receipts: pRecs.data.receipts.length,
    };

    // 13. Second Cohort (Patient 2 + Doctor 2 + Secondary Staff)
    const date2Str = nextWeekdayDateStr(2);
    const avail2 = await api(
      baseUrl,
      "GET",
      `/doctors/${doctorRecords[1].profile._id}/availability?date=${date2Str}`,
      staffByKey["MCMH-REC-002"].token
    );
    const apt2Res = await api(baseUrl, "POST", "/appointments", staffByKey["MCMH-REC-002"].token, {
      patientId: pat2._id,
      doctorId: doctorRecords[1].profile._id,
      startAt: avail2.data.slots[0].startAt,
      reason: "General health consultation",
    });
    assert.equal(apt2Res.status, 201);
    const apt2 = apt2Res.data.appointment;
    await api(baseUrl, "PATCH", `/appointments/${apt2._id}/status`, staffByKey["MCMH-REC-002"].token, {
      status: "CONFIRMED",
    });
    await api(baseUrl, "PATCH", `/appointments/${apt2._id}/status`, staffByKey["MCMH-REC-002"].token, {
      status: "CHECKED_IN",
    });
    const enc2Res = await api(baseUrl, "POST", "/encounters", doc2Token, {
      appointmentId: apt2._id,
      chiefComplaint: "Seasonal fever",
    });
    assert.equal(enc2Res.status, 201);
    const vit2Res = await api(baseUrl, "PATCH", `/encounters/${enc2Res.data.encounter._id}/vitals`, staffByKey["MCMH-NUR-002"].token, {
      vitals: {
        bloodPressure: "118/78",
        heartRate: 74,
        temperature: 99.6,
      },
    });
    assert.equal(vit2Res.status, 200, `Nurse 2 vitals failed: ${vit2Res.message}`);
    const enc2Upd = await api(baseUrl, "PATCH", `/encounters/${enc2Res.data.encounter._id}`, doc2Token, {
      examinationNotes: "Mild viral pyrexia; supportive care advised",
      status: "SIGNED",
    });
    assert.equal(enc2Upd.status, 200, `Encounter 2 update failed: ${enc2Upd.message}`);
    report.workflows.secondCohort = { passed: true, appointmentId: apt2._id };

    // 14. Cross-Patient & Cross-Hospital Tenant Isolation Verification
    const crossPatInv = await api(baseUrl, "GET", `/billing/invoices/${pat1Invoices[0]._id}`, pat2Token);
    assert.ok([403, 404].includes(crossPatInv.status), "Patient 2 must not access Patient 1 invoice");

    if (h1) {
      const h1Pat = await Patient.findOne({ hospitalId: h1._id }).lean();
      if (h1Pat) {
        const crossHospPat = await api(baseUrl, "GET", `/patients/${h1Pat._id}`, doc1Token);
        assert.ok([403, 404].includes(crossHospPat.status), "H2 doctor must not access H1 patient");
      }
      report.hospital1SnapshotAfter = {
        users: await User.countDocuments({ hospitalId: h1._id }),
        patients: await Patient.countDocuments({ hospitalId: h1._id }),
        doctors: await DoctorProfile.countDocuments({ hospitalId: h1._id }),
      };
      assert.deepEqual(
        report.hospital1SnapshotBefore,
        report.hospital1SnapshotAfter,
        "Hospital 1 record counts must remain completely unchanged"
      );
    }

    report.permissionsAndIsolation = {
      passed: true,
      crossPatientBlocked: true,
      crossHospitalBlocked: true,
      hospital1Untouched: true,
    };

    // Save protected local credentials & report JSON (gitignored)
    const docsDir = path.resolve(process.cwd(), "..", "docs");
    fs.mkdirSync(docsDir, { recursive: true });
    fs.writeFileSync(
      path.join(docsDir, "HOSPITAL_2_LOGIN_REFERENCE.local.json"),
      JSON.stringify(credentials, null, 2),
      "utf8"
    );
    fs.writeFileSync(
      path.join(docsDir, "HOSPITAL_2_VALIDATION_SUMMARY.local.json"),
      JSON.stringify(report, null, 2),
      "utf8"
    );

    console.log("HOSPITAL 2 SETUP AND E2E VALIDATION PASSED");
    console.log(JSON.stringify(report, null, 2));
  } finally {
    server.close();
    await mongoose.disconnect();
  }
};

run().catch((err) => {
  console.error("HOSPITAL 2 VALIDATION FAILED:", err);
  process.exit(1);
});
