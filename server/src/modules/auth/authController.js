import { loginUser, refreshUser, logoutUser, createUserAccount } from "./authService.js";
import DoctorProfile from "../doctors/doctorProfileModel.js";

const cookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "strict",
  path: "/api/v1/auth",
};

const setRefreshCookie = (res, token) => {
  res.cookie("refreshToken", token, {
    ...cookieOptions,
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });
};

const clearRefreshCookie = (res) => {
  res.clearCookie("refreshToken", cookieOptions);
};

// POST /api/v1/auth/login
export const login = async (req, res, next) => {
  try {
    const result = await loginUser({
      email: req.body.email,
      password: req.body.password,
      ipAddress: req.ip,
      userAgent: req.get("user-agent"),
    });

    setRefreshCookie(res, result.refreshToken);

    return res.status(200).json({
      success: true,
      message: "Login successful",
      data: {
        user: result.user,
        accessToken: result.accessToken,
      },
    });
  } catch (error) {
    next(error);
  }
};

// POST /api/v1/auth/refresh
export const refresh = async (req, res, next) => {
  try {
    const result = await refreshUser(req.cookies?.refreshToken, {
      ipAddress: req.ip,
      userAgent: req.get("user-agent"),
    });

    setRefreshCookie(res, result.refreshToken);

    return res.status(200).json({
      success: true,
      message: "Token refreshed successfully",
      data: {
        accessToken: result.accessToken,
      },
    });
  } catch (error) {
    clearRefreshCookie(res);
    next(error);
  }
};

// POST /api/v1/auth/logout
export const logout = async (req, res, next) => {
  try {
    await logoutUser(req.cookies?.refreshToken);

    clearRefreshCookie(res);

    return res.status(200).json({
      success: true,
      message: "Logout successful",
    });
  } catch (error) {
    clearRefreshCookie(res);
    next(error);
  }
};

// POST /api/v1/auth/accounts
export const createAccount = async (req, res, next) => {
  try {
    const { name, email, password, phone, role } = req.body;

    let hospitalId;

    if (req.user.role === "SUPER_ADMIN") {
      // Super Admin creates Hospital Admin accounts.
      if (role !== "HOSPITAL_ADMIN") {
        return res.status(403).json({
          success: false,
          message: "Super Admin can create Hospital Admin accounts here",
        });
      }

      // Super Admin selects the hospital.
      hospitalId = req.body.hospitalId;
    } else if (req.user.role === "HOSPITAL_ADMIN") {
      // Hospital Admin can create staff only in their own hospital.
      const allowedStaffRoles = [
        "DOCTOR",
        "NURSE",
        "RECEPTIONIST",
        "LAB_TECHNICIAN",
        "PHARMACIST",
        "ACCOUNTANT",
      ];

      if (!allowedStaffRoles.includes(role)) {
        return res.status(403).json({
          success: false,
          message: "You cannot create this account role",
        });
      }

      // Never trust hospitalId sent by the client.
      hospitalId = req.user.hospitalId;
    } else {
      return res.status(403).json({
        success: false,
        message: "You are not allowed to create accounts",
      });
    }

    if (!hospitalId) {
      return res.status(400).json({
        success: false,
        message: "Hospital assignment is required",
      });
    }

    const user = await createUserAccount({
      name,
      email,
      password,
      phone,
      role,
      hospitalId,
    });

    if (role === "DOCTOR") {
      const rawSuffix = user.id
        .toString()
        .replace(/[^a-zA-Z0-9]/g, "")
        .slice(-6)
        .toUpperCase();
      let regNo =
        typeof req.body.registrationNumber === "string" && req.body.registrationNumber.trim()
          ? req.body.registrationNumber.trim().toUpperCase()
          : `DOC-${rawSuffix || "000001"}`;
      let counter = 1;
      while (
        await DoctorProfile.exists({ hospitalId: user.hospitalId, registrationNumber: regNo })
      ) {
        regNo = `DOC-${rawSuffix || "000001"}-${counter++}`;
      }
      const specialisation =
        typeof req.body.specialisation === "string" && req.body.specialisation.trim()
          ? req.body.specialisation.trim()
          : "General Medicine";

      await DoctorProfile.create({
        hospitalId: user.hospitalId,
        userId: user.id,
        registrationNumber: regNo,
        specialisation,
        approvalStatus: req.body.approvalStatus || "PENDING",
        isActive: true,
      }).catch((err) => {
        // If profile creation encounters duplicate or error, log notice but do not fail account creation
        console.warn("[MEDCORE] Doctor profile provisioning notice:", err.message);
      });
    }

    return res.status(201).json({
      success: true,
      message: "Account created successfully",
      data: { user },
    });
  } catch (error) {
    next(error);
  }
};

// GET /api/v1/auth/me
export const getCurrentUser = async (req, res, next) => {
  try {
    return res.status(200).json({
      success: true,
      message: "Authenticated user retrieved successfully",
      data: {
        user: {
          id: req.user._id,
          name: req.user.name,
          email: req.user.email,
          role: req.user.role,
          hospitalId: req.user.hospitalId,
        },
      },
    });
  } catch (error) {
    next(error);
  }
};
