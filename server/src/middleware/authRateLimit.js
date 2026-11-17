const attempts = new Map();
const windowMs = 15 * 60 * 1000;
const maxAttempts = 10;

const authRateLimit = (req, res, next) => {
  const key = req.ip || "unknown";
  const now = Date.now();
  const entry = attempts.get(key);
  const current = !entry || entry.resetAt <= now ? { count: 0, resetAt: now + windowMs } : entry;
  current.count += 1;
  attempts.set(key, current);
  if (current.count > maxAttempts) {
    res.set("Retry-After", String(Math.ceil((current.resetAt - now) / 1000)));
    return res.status(429).json({
      success: false,
      message: "Too many authentication attempts. Please try again later.",
    });
  }
  next();
};
export default authRateLimit;
