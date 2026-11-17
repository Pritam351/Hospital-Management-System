import express from "express";

import { login, refresh, logout, createAccount, getCurrentUser } from "./authController.js";

import { validateLogin, validateCreateAccount } from "./authValidation.js";

import authenticate from "../../middleware/authenticate.js";
import authorize from "../../middleware/authorize.js";

const router = express.Router();

// Public authentication routes
router.post("/login", validateLogin, login);
router.post("/refresh", refresh);

// Protected authentication routes
router.post("/logout", logout);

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
