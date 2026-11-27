import express from "express";

import { login, refresh, logout, createAccount, getCurrentUser } from "./authController.js";

import { validateLogin, validateCreateAccount } from "./authValidation.js";

import authenticate from "../../middleware/authenticate.js";
import authorize from "../../middleware/authorize.js";
import authRateLimit from "../../middleware/authRateLimit.js";
import csrfOriginCheck from "../../middleware/csrfOriginCheck.js";

const router = express.Router();

// Public authentication routes
router.post("/login", authRateLimit, validateLogin, login);
router.post("/refresh", authRateLimit, csrfOriginCheck, refresh);

// Cookie-authenticated logout (must succeed even when access token is expired)
router.post("/logout", authRateLimit, csrfOriginCheck, logout);

// Current authenticated user
router.get("/me", authenticate, getCurrentUser);

// Trusted account onboarding
router.post(
  "/accounts",
  authenticate,
  authorize("SUPER_ADMIN", "HOSPITAL_ADMIN"),
  validateCreateAccount,
  createAccount
);

export default router;
