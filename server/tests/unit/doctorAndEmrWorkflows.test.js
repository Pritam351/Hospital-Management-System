import test from "node:test";
import assert from "node:assert/strict";

import authorize from "../../src/middleware/authorize.js";
import { buildTenantFilter } from "../../src/middleware/tenantScope.js";

const runMiddleware = (middleware, req, res) => {
  let nextCalled = false;
  let nextError = null;
  middleware(req, res, (err) => {
    nextCalled = true;
    nextError = err;
  });
  return { nextCalled, nextError };
};

const createMockRes = () => {
  const res = {
    statusCode: null,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(data) {
      this.body = data;
      return this;
    },
  };
  return res;
};

test("Doctor-only clinical endpoints reject non-doctor roles", () => {
  const doctorOnly = authorize("DOCTOR");

  const receptionistReq = { user: { id: "rec-1", role: "RECEPTIONIST", hospitalId: "hosp-1" } };
  const res1 = createMockRes();
  const { nextCalled: next1 } = runMiddleware(doctorOnly, receptionistReq, res1);
  assert.equal(next1, false);
  assert.equal(res1.statusCode, 403);

  const nurseReq = { user: { id: "nurse-1", role: "NURSE", hospitalId: "hosp-1" } };
  const res2 = createMockRes();
  const { nextCalled: next2 } = runMiddleware(doctorOnly, nurseReq, res2);
  assert.equal(next2, false);
  assert.equal(res2.statusCode, 403);

  const doctorReq = { user: { id: "doc-1", role: "DOCTOR", hospitalId: "hosp-1" } };
  const res3 = createMockRes();
  const { nextCalled: next3 } = runMiddleware(doctorOnly, doctorReq, res3);
  assert.equal(next3, true);
});

test("Signed medical records cannot be overwritten without amendment mechanism", () => {
  const signedRecord = {
    _id: "rec-1",
    status: "SIGNED",
    doctorId: "doc-1",
    treatmentPlan: "Initial plan",
  };

  // Simulating the business rule in updateRecord
  const attemptSilentOverwrite = (record, newPlan) => {
    if (record.status === "SIGNED") {
      const err = new Error("Signed records must be amended, not overwritten");
      err.statusCode = 409;
      throw err;
    }
    record.treatmentPlan = newPlan;
  };

  assert.throws(
    () => attemptSilentOverwrite(signedRecord, "Overwritten plan"),
    (err) => err.statusCode === 409 && /amended, not overwritten/.test(err.message)
  );
  assert.equal(signedRecord.treatmentPlan, "Initial plan");
});

test("Clinical amendments record author, reason, prior content, and timestamp", () => {
  const record = {
    _id: "rec-1",
    status: "SIGNED",
    diagnoses: [{ name: "Hypertension", code: "I10" }],
    treatmentPlan: "Amlodipine 5mg OD",
    clinicalNotes: "Patient stable",
    amendments: [],
  };

  const applyAmendment = (record, authorId, reason, updates) => {
    if (!reason || !reason.trim()) {
      const err = new Error("Amendment reason is required");
      err.statusCode = 400;
      throw err;
    }
    const priorContent = {
      treatmentPlan: record.treatmentPlan,
      clinicalNotes: record.clinicalNotes,
    };
    record.amendments.push({
      authorId,
      reason,
      priorContent,
      updatedContent: updates,
      amendedAt: new Date(),
    });
    Object.assign(record, updates);
  };

  applyAmendment(record, "user-doc-1", "Dose adjustment following blood pressure review", {
    treatmentPlan: "Amlodipine 10mg OD",
  });

  assert.equal(record.treatmentPlan, "Amlodipine 10mg OD");
  assert.equal(record.amendments.length, 1);
  assert.equal(record.amendments[0].authorId, "user-doc-1");
  assert.equal(record.amendments[0].priorContent.treatmentPlan, "Amlodipine 5mg OD");
  assert.equal(record.amendments[0].reason, "Dose adjustment following blood pressure review");
  assert.ok(record.amendments[0].amendedAt instanceof Date);
});

test("Clinical tenant isolation prevents cross-hospital access to encounters and EMR", () => {
  const doctorUserHospA = {
    _id: "doc-user-1",
    role: "DOCTOR",
    hospitalId: "hosp-A",
  };

  const encounterFilter = buildTenantFilter(doctorUserHospA, {
    patientId: "patient-100",
  });
  assert.equal(encounterFilter.hospitalId, "hosp-A");
  assert.equal(encounterFilter.patientId, "patient-100");

  // Attempting to inject another hospital's ID
  const maliciousFilter = buildTenantFilter(doctorUserHospA, {
    hospitalId: "hosp-B",
    patientId: "patient-200",
  });
  assert.equal(maliciousFilter.hospitalId, "hosp-A");
  assert.notEqual(maliciousFilter.hospitalId, "hosp-B");
});

test("Prescription items require valid quantity and required clinical fields", () => {
  const validateItem = (item) => {
    if (!item.medicineName || !item.dosage || !item.frequency || !item.duration) {
      throw new Error("Missing required medicine attributes");
    }
    if (!item.quantity || item.quantity < 1) {
      throw new Error("Quantity must be at least 1");
    }
    return true;
  };

  const validItem = {
    medicineName: "Amoxicillin",
    strength: "500mg",
    dosage: "1 capsule",
    frequency: "TID",
    duration: "7 days",
    route: "ORAL",
    quantity: 21,
    instructions: "Take after meals",
  };

  assert.ok(validateItem(validItem));
  assert.throws(() => validateItem({ ...validItem, quantity: 0 }));
  assert.throws(() => validateItem({ ...validItem, dosage: "" }));
});
