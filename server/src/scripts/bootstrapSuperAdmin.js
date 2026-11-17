import "dotenv/config";
import mongoose from "mongoose";
import bcrypt from "bcryptjs";

import connectDB from "../config/database.js";
import User from "../modules/users/userModel.js";

const bootstrapSuperAdmin = async () => {
  try {
    const { BOOTSTRAP_ADMIN_NAME, BOOTSTRAP_ADMIN_EMAIL, BOOTSTRAP_ADMIN_PASSWORD } = process.env;

    // Validate bootstrap configuration.
    if (!BOOTSTRAP_ADMIN_NAME?.trim()) {
      throw new Error("BOOTSTRAP_ADMIN_NAME is missing");
    }

    if (!BOOTSTRAP_ADMIN_EMAIL?.trim()) {
      throw new Error("BOOTSTRAP_ADMIN_EMAIL is missing");
    }

    if (
      !BOOTSTRAP_ADMIN_PASSWORD ||
      BOOTSTRAP_ADMIN_PASSWORD.trim().length === 0 ||
      BOOTSTRAP_ADMIN_PASSWORD.length < 8 ||
      Buffer.byteLength(BOOTSTRAP_ADMIN_PASSWORD, "utf8") > 72
    ) {
      throw new Error("Bootstrap password must contain 8–72 UTF-8 bytes");
    }

    await connectDB();

    // Only allow the initial Super Admin to be created once.
    const existingSuperAdmin = await User.findOne({
      role: "SUPER_ADMIN",
    });

    if (existingSuperAdmin) {
      throw new Error("A Super Admin already exists. Bootstrap operation cancelled.");
    }

    const email = BOOTSTRAP_ADMIN_EMAIL.trim().toLowerCase();

    const existingUser = await User.findOne({ email });

    if (existingUser) {
      throw new Error("This email already belongs to an account. Choose another email.");
    }

    const hashedPassword = await bcrypt.hash(BOOTSTRAP_ADMIN_PASSWORD, 12);

    const superAdmin = await User.create({
      name: BOOTSTRAP_ADMIN_NAME.trim(),
      email,
      password: hashedPassword,
      role: "SUPER_ADMIN",
      hospitalId: null,
      isActive: true,
    });

    console.log("Initial Super Admin created successfully.");
    console.log(`Name: ${superAdmin.name}`);
    console.log(`Email: ${superAdmin.email}`);
    console.log(`Role: ${superAdmin.role}`);
    console.log("Hospital assignment: Platform-wide");
  } catch (error) {
    console.error("Super Admin bootstrap failed:", error.message);
    process.exitCode = 1;
  } finally {
    if (mongoose.connection.readyState !== 0) {
      await mongoose.disconnect();
      console.log("MongoDB connection closed.");
    }
  }
};

bootstrapSuperAdmin();
