
import express from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";

const app = express();

// Security middleware
app.use(helmet());

// Request logging
app.use(morgan("dev"));

// CORS configuration
app.use(cors());

// Parse incoming JSON
app.use(express.json({ limit: "10kb" }));

// API health check
app.get("/api/v1/health", (req, res) => {
  res.status(200).json({
    success: true,
    message: "MEDCORE HMS API is running",
    environment: process.env.NODE_ENV || "development",
  });
});

export default app;
