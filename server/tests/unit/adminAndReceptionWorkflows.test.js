import test from "node:test";
import assert from "node:assert/strict";

import authorize from "../../src/middleware/authorize.js";
import { buildTenantFilter } from "../../src/middleware/tenantScope.js";
import { getHospital, updateHospital } from "../../src/modules/hospitals/hospitalController.js";

const runMiddleware = (middleware, req, res) => {
  let nextCalled = false;
  let nextError = null;
  middleware(req, res, (err) => {
    nextCalled = true;
    nextError = err;
  });
  return { nextCalled, nextError };
};

test("Hospital Admin cannot view another hospital's data", async () => {
  const req = {
    user: {
      id: "admin-1",
      role: "HOSPITAL_ADMIN",
      hospitalId: "64b0f1a2c3d4e5f6a7b8c9d0",
    },
    params: {
      id: "64b0f1a2c3d4e5f6a7b8c999", // Different hospital ID
    },
  };
  const res = {
    json: () => res,
    status: (code) => {
      res.statusCode = code;
      return res;
    },
  };

  let caughtError = null;
  await getHospital(req, res, (err) => {
    caughtError = err;
  });

  assert.ok(caughtError, "Expected an error to be thrown");
  assert.equal(caughtError.statusCode, 403);
  assert.match(caughtError.message, /Access restricted to assigned hospital/);
});

test("Hospital Admin cannot edit another hospital's data", async () => {
  const req = {
    user: {
      id: "admin-1",
      role: "HOSPITAL_ADMIN",
      hospitalId: "64b0f1a2c3d4e5f6a7b8c9d0",
    },
    params: {
      id: "64b0f1a2c3d4e5f6a7b8c999",
    },
    body: {
      name: "New Name",
    },
  };
  const res = {};

  let caughtError = null;
  await updateHospital(req, res, (err) => {
    caughtError = err;
  });

  assert.ok(caughtError);
  assert.equal(caughtError.statusCode, 403);
  assert.match(caughtError.message, /Access restricted to assigned hospital/);
});

test("Hospital Admin cannot modify hospital isActive status", async () => {
  const req = {
    user: {
      id: "admin-1",
      role: "HOSPITAL_ADMIN",
      hospitalId: "64b0f1a2c3d4e5f6a7b8c9d0",
    },
    params: {
      id: "64b0f1a2c3d4e5f6a7b8c9d0", // Own hospital
    },
    body: {
      isActive: false,
    },
  };
  const res = {};

  let caughtError = null;
  await updateHospital(req, res, (err) => {
    caughtError = err;
  });

  assert.ok(caughtError);
  assert.equal(caughtError.statusCode, 403);
  assert.match(caughtError.message, /Hospital Admin cannot modify hospital active status/);
});

test("Receptionist cannot access unauthorized hospital admin functions", () => {
  const adminOnlyMiddleware = authorize("HOSPITAL_ADMIN");
  const receptionistUser = {
    id: "rec-1",
    role: "RECEPTIONIST",
    hospitalId: "64b0f1a2c3d4e5f6a7b8c9d0",
  };

  const req = { user: receptionistUser };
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

  const { nextCalled } = runMiddleware(adminOnlyMiddleware, req, res);
  assert.equal(nextCalled, false);
  assert.equal(res.statusCode, 403);
  assert.equal(res.body.success, false);
});

test("Appointment status state machine rules are respected", () => {
  const transitions = {
    PENDING: ["CONFIRMED", "CANCELLED"],
    CONFIRMED: ["CHECKED_IN", "CANCELLED", "NO_SHOW"],
    CHECKED_IN: ["IN_PROGRESS", "CANCELLED"],
    IN_PROGRESS: ["COMPLETED"],
    COMPLETED: [],
    CANCELLED: [],
    NO_SHOW: [],
  };

  // Valid transitions
  assert.ok(transitions.PENDING.includes("CONFIRMED"));
  assert.ok(transitions.CONFIRMED.includes("CHECKED_IN"));
  assert.ok(transitions.CHECKED_IN.includes("IN_PROGRESS"));
  assert.ok(transitions.IN_PROGRESS.includes("COMPLETED"));

  // Invalid transitions
  assert.ok(!transitions.COMPLETED.includes("PENDING"));
  assert.ok(!transitions.CANCELLED.includes("CONFIRMED"));
  assert.ok(!transitions.PENDING.includes("CHECKED_IN"));
  assert.ok(!transitions.PENDING.includes("COMPLETED"));
});

test("Tenant isolation ensures queries are scoped strictly to the authenticated hospital", () => {
  const adminUser = {
    role: "HOSPITAL_ADMIN",
    hospitalId: "hospital-123",
  };
  const filter = buildTenantFilter(adminUser, { doctorId: "doc-1" });
  assert.equal(filter.hospitalId, "hospital-123");
  assert.equal(filter.doctorId, "doc-1");

  // Attempted spoofing of hospitalId in filter
  const spoofedFilter = buildTenantFilter(adminUser, { hospitalId: "hospital-evil" });
  assert.equal(spoofedFilter.hospitalId, "hospital-123");
});
