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
] = await Promise.all([
  import("../../src/app.js"),
  import("../../src/config/env.js"),
  import("../../src/modules/hospitals/hospitalModel.js"),
  import("../../src/modules/users/userModel.js"),
  import("../../src/modules/patients/patientModel.js"),
]);

const E2E_DB_NAME = "medcore_hms_e2e_test";
const E2E_PASSWORD = "E2eTestPass#2026!";

const seedE2EData = async () => {
  await mongoose.connection.dropDatabase();

  const hospital = await Hospital.create({
    name: "MedCore E2E Test Hospital",
    code: "E2EH01",
    email: "contact@e2eh01.medcore.test",
    phone: "9000000001",
    status: "VERIFIED",
    isActive: true,
    address: {
      city: "Kolkata",
      state: "West Bengal",
      country: "India",
    },
  });

  const passwordHash = await bcrypt.hash(E2E_PASSWORD, 10);

  await User.create({
    hospitalId: hospital._id,
    name: "E2E Hospital Admin",
    email: "e2e.admin@medcore.test",
    password: passwordHash,
    phone: "9000000002",
    role: "HOSPITAL_ADMIN",
    isActive: true,
    isEmailVerified: true,
  });

  const patientUser = await User.create({
    hospitalId: hospital._id,
    name: "E2E Patient User",
    email: "e2e.patient@medcore.test",
    password: passwordHash,
    phone: "9000000003",
    role: "PATIENT",
    isActive: true,
    isEmailVerified: true,
  });

  await Patient.create({
    hospitalId: hospital._id,
    userId: patientUser._id,
    mrn: "MRN-E2E-0001",
    firstName: "E2E",
    lastName: "Patient",
    phone: "9000000003",
    email: "e2e.patient@medcore.test",
    gender: "OTHER",
    isActive: true,
  });
};

let server;

const start = async () => {
  const config = validateEnv();
  await mongoose.connect(config.mongoUri, {
    dbName: E2E_DB_NAME,
    serverSelectionTimeoutMS: 10000,
  });

  if (mongoose.connection.name !== E2E_DB_NAME) {
    throw new Error(`Refusing to run E2E server against non-test DB: ${mongoose.connection.name}`);
  }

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
    if (mongoose.connection.readyState === 1 && mongoose.connection.name === E2E_DB_NAME) {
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
