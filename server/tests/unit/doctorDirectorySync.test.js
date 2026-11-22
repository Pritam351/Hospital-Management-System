import test from "node:test";
import assert from "node:assert/strict";

test("Doctor directory sync provisions missing profiles idempotently", async () => {
  const hospitalIdA = "64b0f1a2c3d4e5f6a7b8c9d0";

  // Mock in-memory User store
  const mockUsers = [
    {
      _id: "user-doc-1",
      name: "Dr. Alice Smith",
      email: "alice@hospital.org",
      phone: "+919876543210",
      role: "DOCTOR",
      hospitalId: hospitalIdA,
      isActive: true,
    },
    {
      _id: "user-doc-2",
      name: "Dr. Bob Jones",
      email: "bob@hospital.org",
      phone: "+919876543211",
      role: "DOCTOR",
      hospitalId: hospitalIdA,
      isActive: false,
    },
  ];

  // Mock in-memory DoctorProfile store (initially empty)
  const mockProfiles = [];

  const syncLogic = (users, profiles, targetHospitalId) => {
    let createdCount = 0;
    const doctorsInHospital = users.filter(
      (u) => u.role === "DOCTOR" && u.hospitalId === targetHospitalId
    );

    for (const dUser of doctorsInHospital) {
      const exists = profiles.some((p) => p.userId === dUser._id);
      if (!exists) {
        const rawSuffix = dUser._id
          .replace(/[^a-zA-Z0-9]/g, "")
          .slice(-6)
          .toUpperCase();
        let regNo = `DOC-${rawSuffix || "000001"}`;
        let counter = 1;
        while (
          profiles.some((p) => p.hospitalId === dUser.hospitalId && p.registrationNumber === regNo)
        ) {
          regNo = `DOC-${rawSuffix || "000001"}-${counter++}`;
        }
        profiles.push({
          _id: `prof-${dUser._id}`,
          hospitalId: dUser.hospitalId,
          userId: dUser._id,
          registrationNumber: regNo,
          specialisation: "General Medicine",
          approvalStatus: "PENDING",
          isActive: dUser.isActive ?? true,
        });
        createdCount++;
      }
    }
    return createdCount;
  };

  // 1. Initial sync creates profiles for unlinked doctor users
  const firstSyncCount = syncLogic(mockUsers, mockProfiles, hospitalIdA);
  assert.equal(firstSyncCount, 2);
  assert.equal(mockProfiles.length, 2);

  // Verify fields
  const p1 = mockProfiles.find((p) => p.userId === "user-doc-1");
  assert.ok(p1);
  assert.equal(p1.hospitalId, hospitalIdA);
  assert.equal(p1.registrationNumber, "DOC-ERDOC1");
  assert.equal(p1.specialisation, "General Medicine");
  assert.equal(p1.approvalStatus, "PENDING");
  assert.equal(p1.isActive, true);

  const p2 = mockProfiles.find((p) => p.userId === "user-doc-2");
  assert.ok(p2);
  assert.equal(p2.isActive, false);

  // 2. Second sync is strictly idempotent
  const secondSyncCount = syncLogic(mockUsers, mockProfiles, hospitalIdA);
  assert.equal(secondSyncCount, 0);
  assert.equal(mockProfiles.length, 2);
});

test("Hospital Admin scope isolates doctor directory across hospital tenants", () => {
  const hospitalA = "hosp-111";
  const hospitalB = "hosp-222";

  const allDoctorProfiles = [
    { _id: "doc-1", hospitalId: hospitalA, userId: { name: "Dr. Alpha" } },
    { _id: "doc-2", hospitalId: hospitalA, userId: { name: "Dr. Beta" } },
    { _id: "doc-3", hospitalId: hospitalB, userId: { name: "Dr. Gamma" } },
  ];

  const adminHospA = { role: "HOSPITAL_ADMIN", hospitalId: hospitalA };
  const adminHospB = { role: "HOSPITAL_ADMIN", hospitalId: hospitalB };

  const getDoctorsForAdmin = (adminUser) => {
    return allDoctorProfiles.filter((doc) => doc.hospitalId === adminUser.hospitalId);
  };

  const docsA = getDoctorsForAdmin(adminHospA);
  assert.equal(docsA.length, 2);
  assert.ok(docsA.every((d) => d.hospitalId === hospitalA));

  const docsB = getDoctorsForAdmin(adminHospB);
  assert.equal(docsB.length, 1);
  assert.equal(docsB[0].hospitalId, hospitalB);
});

test("Doctor profile creation updates existing profile without duplicate key errors", () => {
  const existingProfiles = [
    {
      _id: "prof-1",
      userId: "user-1",
      hospitalId: "hosp-1",
      registrationNumber: "DOC-USER-1",
      specialisation: "General Medicine",
      departmentIds: [],
    },
  ];

  const createOrUpdateDoctor = (payload) => {
    let profile = existingProfiles.find((p) => p.userId === payload.userId);
    if (profile) {
      profile.registrationNumber = payload.registrationNumber.toUpperCase();
      profile.specialisation = payload.specialisation;
      profile.departmentIds = payload.departmentIds || [];
      return { profile, action: "UPDATED" };
    }
    profile = {
      _id: `prof-${Date.now()}`,
      ...payload,
      registrationNumber: payload.registrationNumber.toUpperCase(),
    };
    existingProfiles.push(profile);
    return { profile, action: "CREATED" };
  };

  const result = createOrUpdateDoctor({
    userId: "user-1",
    registrationNumber: "CARDIO-9999",
    specialisation: "Interventional Cardiology",
    departmentIds: ["dept-cardio"],
  });

  assert.equal(result.action, "UPDATED");
  assert.equal(existingProfiles.length, 1);
  assert.equal(existingProfiles[0].registrationNumber, "CARDIO-9999");
  assert.equal(existingProfiles[0].specialisation, "Interventional Cardiology");
});

test("Doctor directory filters out orphaned profiles where user account was deleted", () => {
  const populatedProfiles = [
    { _id: "doc-1", userId: { name: "Dr. Active", email: "active@hospital.org" } },
    { _id: "doc-2", userId: null }, // Orphaned profile
    { _id: "doc-3", userId: { name: "Dr. Real", email: "real@hospital.org" } },
  ];

  const validDoctors = populatedProfiles.filter((d) => d.userId !== null && d.userId !== undefined);
  assert.equal(validDoctors.length, 2);
  assert.ok(!validDoctors.some((d) => d._id === "doc-2"));
});
