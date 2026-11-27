const parseKey = (req) => {
  const ip = req.ip || "unknown";
  const routePath = req.route?.path || req.path || "";
  return `${ip}:${req.method}:${req.baseUrl}${routePath}`;
};

const publicRateLimit = (limit = 120, windowMs = 15 * 60 * 1000) => {
  const buckets = new Map();

  return (req, res, next) => {
    const key = parseKey(req);
    const now = Date.now();

    if (buckets.size > 10000) {
      for (const [bucketKey, bucketValue] of buckets.entries()) {
        if (bucketValue.resetAt <= now) {
          buckets.delete(bucketKey);
        }
      }
    }

    const bucket = buckets.get(key);
    const current =
      !bucket || bucket.resetAt <= now ? { count: 0, resetAt: now + windowMs } : bucket;
    current.count += 1;
    buckets.set(key, current);

    const remaining = Math.max(limit - current.count, 0);
    const retryAfterSeconds = Math.max(Math.ceil((current.resetAt - now) / 1000), 1);

    res.set("X-RateLimit-Limit", String(limit));
    res.set("X-RateLimit-Remaining", String(remaining));
    res.set("X-RateLimit-Reset", String(Math.ceil(current.resetAt / 1000)));

    if (current.count > limit) {
      res.set("Retry-After", String(retryAfterSeconds));
      return res
        .status(429)
        .json({ success: false, message: "Too many requests. Please try again later." });
    }
    return next();
  };
};

export default publicRateLimit;
