const getAllowedOrigins = () =>
  (process.env.CORS_ORIGINS || "http://localhost:5173,http://127.0.0.1:5173")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);

/**
 * Lightweight CSRF guard for cookie-authenticated endpoints (e.g. /auth/logout, /auth/refresh).
 *
 * Strategy:
 *  1. If the Origin header is present and is in the CORS allowlist → allow (our frontend).
 *  2. If Origin is absent → allow (server-to-server or same-origin curl).
 *  3. If Origin is present but NOT in the allowlist → block (genuine cross-site attack).
 *
 * Note: We intentionally do NOT block on Sec-Fetch-Site: cross-site because the frontend
 * and backend are deployed on different sub-domains (cross-origin SPA architecture).
 * Cookie theft / CSRF is already prevented by SameSite: strict on the refresh cookie.
 */
const csrfOriginCheck = (req, res, next) => {
  const origin = req.get?.("origin");

  // Block only when an explicit foreign origin is supplied.
  if (origin && !getAllowedOrigins().includes(origin)) {
    return res.status(403).json({
      success: false,
      message: "Origin is not allowed",
    });
  }

  return next();
};

export default csrfOriginCheck;
