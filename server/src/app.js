import express from "express";
import cors from "cors";
import helmet from "helmet";
import cookieParser from "cookie-parser";

import authRoutes from "./modules/auth/authRoutes.js";
import hospitalRoutes from "./modules/hospitals/hospitalRoutes.js";
import patientRoutes from "./modules/patients/patientRoutes.js";
import userRoutes from "./modules/users/userRoutes.js";
import departmentRoutes from "./modules/departments/departmentRoutes.js";
import staffRoutes from "./modules/staff/staffRoutes.js";
import doctorRoutes from "./modules/doctors/doctorRoutes.js";
import scheduleRoutes from "./modules/schedules/scheduleRoutes.js";
import appointmentRoutes from "./modules/appointments/appointmentRoutes.js";
import encounterRoutes from "./modules/encounters/encounterRoutes.js";
import medicalRecordRoutes from "./modules/medicalRecords/medicalRecordRoutes.js";
import prescriptionRoutes from "./modules/prescriptions/prescriptionRoutes.js";
import laboratoryRoutes from "./modules/laboratory/laboratoryRoutes.js";
import pharmacyRoutes from "./modules/pharmacy/pharmacyRoutes.js";
import billingRoutes from "./modules/billing/billingRoutes.js";
import analyticsRoutes from "./modules/analytics/analyticsRoutes.js";
import publicRoutes from "./modules/public/publicRoutes.js";

import requestId from "./middleware/requestId.js";
import requestLogger from "./middleware/requestLogger.js";
import notFound from "./middleware/notFound.js";
import errorHandler from "./middleware/errorHandler.js";

const app = express();

// If deployed behind a trusted reverse proxy, configure trust proxy
// explicitly for that deployment. Do not enable it indiscriminately.

// 1. Request tracking
app.use(requestId);

// 2. Security headers
app.use(helmet());

// 3. CORS allowlist
const allowedOrigins = (process.env.CORS_ORIGINS || "http://localhost:5173,http://127.0.0.1:5173")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

app.use(
  cors({
    origin(origin, callback) {
      // Requests without an Origin header include server-to-server calls.
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }

      return callback(new Error("Origin is not allowed by CORS"));
    },
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization", "X-Request-ID"],
    exposedHeaders: ["X-Request-ID"],
  })
);

// 4. Request logging
app.use(requestLogger);

// 5. Request parsers
app.use(express.json({ limit: "10kb" }));
app.use(express.urlencoded({ extended: false, limit: "10kb" }));
app.use(cookieParser());

// 6. Health check
app.get("/api/v1/health", (req, res) => {
  res.status(200).json({
    success: true,
    message: "MEDCORE HMS API is running",
    environment: process.env.NODE_ENV || "development",
    requestId: req.id,
    timestamp: new Date().toISOString(),
  });
});

// 7. API routes
app.use("/api/v1/public", publicRoutes);
app.use("/api/v1/auth", authRoutes);
app.use("/api/v1/hospitals", hospitalRoutes);
app.use("/api/v1/patients", patientRoutes);
app.use("/api/v1/users", userRoutes);
app.use("/api/v1/departments", departmentRoutes);
app.use("/api/v1/staff", staffRoutes);
app.use("/api/v1/doctors", doctorRoutes);
app.use("/api/v1/doctors", scheduleRoutes);
app.use("/api/v1/appointments", appointmentRoutes);
app.use("/api/v1/encounters", encounterRoutes);
app.use("/api/v1/medical-records", medicalRecordRoutes);
app.use("/api/v1/prescriptions", prescriptionRoutes);
app.use("/api/v1/laboratory", laboratoryRoutes);
app.use("/api/v1/pharmacy", pharmacyRoutes);
app.use("/api/v1/billing", billingRoutes);
app.use("/api/v1/analytics", analyticsRoutes);
// 8. Unknown routes
app.use(notFound);

// 9. Central error handler — must remain last
app.use(errorHandler);

export default app;
