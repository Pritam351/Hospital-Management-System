import "dotenv/config";

import app from "./app.js";
import connectDB from "./config/database.js";
import validateEnv from "./config/env.js";
import mongoose from "mongoose";

let server;

const startServer = async () => {
  try {
    const config = validateEnv();

    await connectDB();

    server = app.listen(config.port, () => {
      console.log("----------------------------------");
      console.log("MEDCORE HMS API started");
      console.log(`Environment: ${config.nodeEnv}`);
      console.log(`Port: ${config.port}`);
      console.log(`Health: http://localhost:${config.port}/api/v1/health`);
      console.log("----------------------------------");
    });
  } catch (error) {
    console.error("Application startup failed:", error.message);
    process.exit(1);
  }
};

const shutdown = (signal) => {
  console.log(`${signal} received. Shutting down gracefully...`);

  if (!server) {
    mongoose.disconnect().finally(() => process.exit(0));
    return;
  }

  server.close(async () => {
    try {
      await mongoose.disconnect();
      console.log("MongoDB disconnected. Server stopped.");
      process.exit(0);
    } catch (error) {
      console.error("Shutdown error:", error.message);
      process.exit(1);
    }
  });

  setTimeout(() => {
    console.error("Graceful shutdown timed out.");
    process.exit(1);
  }, 10000).unref();
};

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));

process.on("unhandledRejection", (error) => {
  console.error("Unhandled promise rejection:", error);
  shutdown("unhandledRejection");
});

startServer();
