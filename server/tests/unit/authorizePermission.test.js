import test from "node:test";
import assert from "node:assert/strict";

import authorizePermission from "../../src/middleware/authorizePermission.js";
import { PERMISSIONS } from "../../src/config/permissions.js";

const runMiddleware = (middleware, user) => {
  const req = { user };
  const result = {
    statusCode: null,
    body: null,
    nextCalled: false,
  };

  const res = {
    status(code) {
      result.statusCode = code;
      return this;
    },
    json(body) {
      result.body = body;
      return this;
    },
  };

  middleware(req, res, () => {
    result.nextCalled = true;
  });

  return result;
};

test("Doctor can create prescriptions", () => {
  const middleware = authorizePermission(PERMISSIONS.PRESCRIPTION_CREATE);

  const result = runMiddleware(middleware, {
    id: "doctor-1",
    role: "DOCTOR",
  });

  assert.equal(result.nextCalled, true);
  assert.equal(result.statusCode, null);
});

test("Nurse cannot create prescriptions", () => {
  const middleware = authorizePermission(PERMISSIONS.PRESCRIPTION_CREATE);

  const result = runMiddleware(middleware, {
    id: "nurse-1",
    role: "NURSE",
  });

  assert.equal(result.nextCalled, false);
  assert.equal(result.statusCode, 403);
});

test("Unauthenticated user receives 401", () => {
  const middleware = authorizePermission(PERMISSIONS.PATIENT_REGISTER);

  const result = runMiddleware(middleware, null);

  assert.equal(result.nextCalled, false);
  assert.equal(result.statusCode, 401);
});

test("Invalid permission configuration is rejected", () => {
  assert.throws(() => authorizePermission("invalid:permission"), /Invalid permission configured/);
});
