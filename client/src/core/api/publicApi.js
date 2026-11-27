const baseUrl = import.meta.env?.VITE_API_URL || "http://localhost:5000/api/v1";

const DEFAULT_DIRECTORY_CACHE_TTL_MS = 60 * 1000;
const inFlight = new Map();
const cache = new Map();
const rateLimitedUntil = new Map();

const parseRetryAfterSeconds = (headerValue) => {
  if (!headerValue) return 0;
  const numeric = Number(headerValue);
  if (Number.isFinite(numeric) && numeric > 0) {
    return Math.ceil(numeric);
  }
  const parsedDate = Date.parse(headerValue);
  if (!Number.isNaN(parsedDate)) {
    return Math.max(Math.ceil((parsedDate - Date.now()) / 1000), 1);
  }
  return 0;
};

const createRateLimitError = (message, retryAfterSeconds) => {
  const err = new Error(message || "Too many requests. Please try again later.");
  err.status = 429;
  err.retryAfter = retryAfterSeconds;
  return err;
};

export const clearPublicApiCache = () => {
  cache.clear();
  inFlight.clear();
  rateLimitedUntil.clear();
};

const request = async (path, { cacheTtlMs = DEFAULT_DIRECTORY_CACHE_TTL_MS } = {}) => {
  const now = Date.now();

  if (cacheTtlMs > 0) {
    const cached = cache.get(path);
    if (cached && cached.expiresAt > now) {
      return cached.data;
    }
    if (cached) {
      cache.delete(path);
    }
  }

  const blockedUntil = rateLimitedUntil.get(path) || 0;
  if (blockedUntil > now) {
    const waitSeconds = Math.max(Math.ceil((blockedUntil - now) / 1000), 1);
    throw createRateLimitError(
      `Too many requests. Please wait ${waitSeconds}s and try again.`,
      waitSeconds
    );
  }

  if (inFlight.has(path)) {
    return inFlight.get(path);
  }

  const promise = (async () => {
    const response = await fetch(`${baseUrl}${path}`);
    const payload = await response.json().catch(() => ({}));

    if (response.status === 429) {
      const retryAfter = parseRetryAfterSeconds(response.headers?.get?.("Retry-After")) || 15;
      rateLimitedUntil.set(path, Date.now() + retryAfter * 1000);
      throw createRateLimitError(
        payload.message || "Too many requests. Please try again later.",
        retryAfter
      );
    }

    if (!response.ok) {
      const err = new Error(payload.message || "This information is currently unavailable.");
      err.status = response.status;
      throw err;
    }

    if (cacheTtlMs > 0) {
      cache.set(path, { data: payload.data, expiresAt: Date.now() + cacheTtlMs });
    }

    return payload.data;
  })().finally(() => {
    inFlight.delete(path);
  });

  inFlight.set(path, promise);
  return promise;
};

export const publicApi = {
  hospitals: () => request("/public/hospitals?limit=50"),
  hospital: (id) => request(`/public/hospitals/${id}`),
  departments: () => request("/public/departments"),
  doctors: (hospitalId = "", departmentId = "") => {
    const params = new URLSearchParams({
      ...(hospitalId ? { hospitalId } : {}),
      ...(departmentId ? { departmentId } : {}),
    });
    const query = params.toString();
    return request(query ? `/public/doctors?${query}` : "/public/doctors");
  },
  doctor: (id) => request(`/public/doctors/${id}`),
  availability: (id, date) =>
    request(`/public/doctors/${id}/availability?date=${date}`, { cacheTtlMs: 0 }),
  book: async (payload) => {
    const response = await fetch(`${baseUrl}/public/appointments`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const body = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(body.message || "Appointment request could not be submitted.");
    return body.data;
  },
  login: async (email, password) => {
    const response = await fetch(`${baseUrl}/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ email, password }),
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(payload.message || "Sign in was unsuccessful.");
    return payload.data;
  },
};
