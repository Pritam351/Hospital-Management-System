
import test from "node:test";
import assert from "node:assert/strict";

import { buildTenantFilter } from "../../src/middleware/tenantScope.js";

test("Hospital user can access only their own hospital", () => {
  const user = {
    role: "HOSPITAL_ADMIN",
    hospitalId: "hospital-A",
  };

  const filter = buildTenantFilter(user);

  assert.deepEqual(filter, {
    hospitalId: "hospital-A",
  });
});

test("Client cannot override the authenticated hospital ID", () => {
  const user = {
    role: "RECEPTIONIST",
    hospitalId: "hospital-A",
  };

  const filter = buildTenantFilter(user, {
    hospitalId: "hospital-B",
    isActive: true,
  });

  assert.deepEqual(filter, {
    hospitalId: "hospital-A",
    isActive: true,
  });
});

test("Super Admin can access platform-wide data", () => {
  const user = {
    role: "SUPER_ADMIN",
  };

  const filter = buildTenantFilter(user, {
    isActive: true,
  });

  assert.deepEqual(filter, {
    isActive: true,
  });
});

test("Reject requests without an authenticated user", () => {
  assert.throws(
    () => buildTenantFilter(null),
    /Authenticated user is required/
  );
});

test("Reject hospital users without hospital assignment", () => {
  const user = {
    role: "HOSPITAL_ADMIN",
    hospitalId: null,
  };

  assert.throws(
    () => buildTenantFilter(user),
    /Hospital access is not assigned/
  );
});
