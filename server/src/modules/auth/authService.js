import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import crypto from "node:crypto";
import mongoose from "mongoose";

import User from "../users/userModel.js";
import RefreshSession from "./refreshSessionModel.js";
import Hospital from "../hospitals/hospitalModel.js";

const ACCESS_SECRET = process.env.JWT_ACCESS_SECRET;
const REFRESH_SECRET = process.env.JWT_REFRESH_SECRET;

const ACCESS_EXPIRY = process.env.JWT_ACCESS_EXPIRES_IN || "15m";
const REFRESH_EXPIRY = process.env.JWT_REFRESH_EXPIRES_IN || "7d";

const hashToken = (token) => crypto.createHash("sha256").update(token).digest("hex");

const getTokenExpiry = (token) => {
  const decoded = jwt.decode(token);

  if (!decoded?.exp) {
    throw new Error("Invalid token expiry");
  }

  return new Date(decoded.exp * 1000);
};

const generateAccessToken = (user) => {
  if (!ACCESS_SECRET) {
    throw new Error("JWT_ACCESS_SECRET is not configured");
  }

  return jwt.sign(
    {
      tokenType: "access",
      role: user.role,
      hospitalId: user.hospitalId || null,
    },
    ACCESS_SECRET,
    {
      subject: user._id.toString(),
      expiresIn: ACCESS_EXPIRY,
    }
  );
};

const generateRefreshToken = (user) => {
  if (!REFRESH_SECRET) {
    throw new Error("JWT_REFRESH_SECRET is not configured");
  }

  return jwt.sign({ tokenType: "refresh" }, REFRESH_SECRET, {
    subject: user._id.toString(),
    expiresIn: REFRESH_EXPIRY,
  });
};

const createSession = async (user, token, metadata = {}) => {
  await RefreshSession.create({
    userId: user._id,
    tokenHash: hashToken(token),
    expiresAt: getTokenExpiry(token),
    ipAddress: metadata.ipAddress || null,
    userAgent: metadata.userAgent || null,
  });
};

export const loginUser = async ({ email, password, ipAddress, userAgent }) => {
  const user = await User.findOne({
    email: email.trim().toLowerCase(),
  }).select("+password");

  if (!user || !user.isActive) {
    throw new Error("Invalid email or password");
  }

  const passwordMatches = await bcrypt.compare(password, user.password);

  if (!passwordMatches) {
    throw new Error("Invalid email or password");
  }

  const accessToken = generateAccessToken(user);
  const refreshToken = generateRefreshToken(user);

  await createSession(user, refreshToken, {
    ipAddress,
    userAgent,
  });

  return {
    user: {
      id: user._id,
      name: user.name,
      email: user.email,
      role: user.role,
      hospitalId: user.hospitalId,
    },
    accessToken,
    refreshToken,
  };
};

export const refreshUser = async (token, metadata = {}) => {
  if (!token || !REFRESH_SECRET) {
    throw new Error("Invalid refresh session");
  }

  let decoded;

  try {
    decoded = jwt.verify(token, REFRESH_SECRET);
  } catch {
    throw new Error("Invalid or expired refresh token");
  }

  if (decoded.tokenType !== "refresh" || !decoded.sub) {
    throw new Error("Invalid refresh token");
  }

  const tokenHash = hashToken(token);

  const session = await RefreshSession.findOne({
    tokenHash,
    userId: decoded.sub,
    expiresAt: { $gt: new Date() },
  });

  if (!session) {
    throw new Error("Refresh session not found or expired");
  }

  if (session.revokedAt) {
    // A previously rotated token was reused.
    // Revoke remaining sessions for this user.
    await RefreshSession.updateMany(
      { userId: session.userId, revokedAt: null },
      { $set: { revokedAt: new Date() } }
    );

    throw new Error("Refresh token reuse detected");
  }

  const user = await User.findById(session.userId);

  if (!user || !user.isActive) {
    await RefreshSession.updateMany(
      { userId: session.userId, revokedAt: null },
      { $set: { revokedAt: new Date() } }
    );

    throw new Error("User account is unavailable");
  }

  const newAccessToken = generateAccessToken(user);
  const newRefreshToken = generateRefreshToken(user);
  const newTokenHash = hashToken(newRefreshToken);

  // Atomically revoke the old session.
  const revokedSession = await RefreshSession.findOneAndUpdate(
    {
      _id: session._id,
      revokedAt: null,
      expiresAt: { $gt: new Date() },
    },
    {
      $set: {
        revokedAt: new Date(),
        replacedByTokenHash: newTokenHash,
      },
    },
    { returnDocument: "after" }
  );

  if (!revokedSession) {
    throw new Error("Refresh session has already been used");
  }

  await createSession(user, newRefreshToken, metadata);

  return {
    accessToken: newAccessToken,
    refreshToken: newRefreshToken,
  };
};

export const logoutUser = async (token) => {
  if (!token || typeof token !== "string" || !REFRESH_SECRET) {
    return { revoked: false, reason: "missing_or_unconfigured" };
  }

  let decoded;
  try {
    decoded = jwt.verify(token, REFRESH_SECRET);
  } catch {
    return { revoked: false, reason: "invalid_or_expired" };
  }

  if (decoded?.tokenType !== "refresh" || !decoded?.sub) {
    return { revoked: false, reason: "invalid_payload" };
  }

  const result = await RefreshSession.updateOne(
    {
      tokenHash: hashToken(token),
      userId: decoded.sub,
      revokedAt: null,
      expiresAt: { $gt: new Date() },
    },
    {
      $set: { revokedAt: new Date() },
    }
  );

  return {
    revoked: Boolean(result?.modifiedCount),
    reason: result?.modifiedCount ? "revoked" : "not_found_or_already_revoked",
  };
};

export const createUserAccount = async ({
  name,
  email,
  password,
  phone = null,
  role,
  hospitalId = null,
}) => {
  // Validate required fields
  if (
    typeof name !== "string" ||
    !name.trim() ||
    typeof email !== "string" ||
    !email.trim() ||
    typeof password !== "string"
  ) {
    const error = new Error("Name, email and password are required");
    error.statusCode = 400;
    throw error;
  }

  if (password.trim().length === 0) {
    const error = new Error("Password cannot contain only whitespace");
    error.statusCode = 400;
    throw error;
  }

  if (password.length < 8 || Buffer.byteLength(password, "utf8") > 72) {
    const error = new Error("Password must contain 8–72 UTF-8 bytes");
    error.statusCode = 400;
    throw error;
  }

  const normalizedName = name.trim();
  const normalizedEmail = email.trim().toLowerCase();

  // Only roles provisioned through trusted onboarding.
  const allowedRoles = [
    "HOSPITAL_ADMIN",
    "DOCTOR",
    "NURSE",
    "RECEPTIONIST",
    "LAB_TECHNICIAN",
    "PHARMACIST",
    "ACCOUNTANT",
    "PATIENT",
  ];

  if (!allowedRoles.includes(role)) {
    const error = new Error("Invalid account role");
    error.statusCode = 400;
    throw error;
  }

  // Hospital assignment is mandatory for these accounts.
  if (!hospitalId) {
    const error = new Error("Hospital assignment is required");
    error.statusCode = 400;
    throw error;
  }

  // Validate MongoDB ObjectId before querying.
  if (!mongoose.Types.ObjectId.isValid(hospitalId)) {
    const error = new Error("Invalid hospital ID");
    error.statusCode = 400;
    throw error;
  }

  // Confirm that the hospital exists and is active.
  const hospital = await Hospital.findOne({
    _id: hospitalId,
    isActive: true,
  });

  if (!hospital) {
    const error = new Error("Hospital not found or inactive");
    error.statusCode = 404;
    throw error;
  }

  // Check duplicate email.
  const existingUser = await User.findOne({
    email: normalizedEmail,
  });

  if (existingUser) {
    const error = new Error("An account with this email already exists");
    error.statusCode = 409;
    throw error;
  }

  // Hash password before saving.
  const hashedPassword = await bcrypt.hash(password, 12);

  try {
    const user = await User.create({
      name: normalizedName,
      email: normalizedEmail,
      password: hashedPassword,
      phone: phone?.trim() || null,
      role,
      hospitalId: hospital._id,
    });

    return {
      id: user._id,
      name: user.name,
      email: user.email,
      phone: user.phone,
      role: user.role,
      hospitalId: user.hospitalId,
    };
  } catch (error) {
    // Handle duplicate email if two requests race.
    if (error.code === 11000) {
      const duplicateError = new Error("An account with this email already exists");
      duplicateError.statusCode = 409;
      throw duplicateError;
    }

    throw error;
  }
};
