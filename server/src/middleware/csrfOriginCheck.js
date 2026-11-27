const getAllowedOrigins = () =>
  (process.env.CORS_ORIGINS || "http://localhost:5173,http://127.0.0.1:5173")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);

/**
 * Lightweight CSRF guard for cookie-authenticated endpoints (e.g. /auth/logout, /auth/refresh).
 * Blocks cross-site browser requests via Sec-Fetch-Site and validates Origin against the CORS allowlist.
 */
const csrfOriginCheck = (req, res, next) => {
  const secFetchSite = req.get?.("sec-fetch-site");
  if (typeof secFetchSite === "string" && secFetchSite.toLowerCase() === "cross-site") {
    return res.status(403).json({
      success: false,
      message: "Cross-site request blocked",
    });
  }

  const origin = req.get?.("origin");
  if (origin && !getAllowedOrigins().includes(origin)) {
    return res.status(403).json({
      success: false,
      message: "Origin is not allowed",
    });
  }

  return next();
};

export default csrfOriginCheck;
