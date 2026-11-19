const buckets = new Map();
const publicRateLimit =
  (limit = 30, windowMs = 15 * 60 * 1000) =>
  (req, res, next) => {
    const key = `${req.ip || "unknown"}:${req.baseUrl}`;
    const now = Date.now();
    const bucket = buckets.get(key);
    const current =
      !bucket || bucket.resetAt <= now ? { count: 0, resetAt: now + windowMs } : bucket;
    current.count += 1;
    buckets.set(key, current);
    if (current.count > limit) {
      return res
        .status(429)
        .json({ success: false, message: "Too many requests. Please try again later." });
    }
    next();
  };
export default publicRateLimit;
