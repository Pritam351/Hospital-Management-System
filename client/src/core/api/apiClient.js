import { API_BASE_URL } from "../../config/apiConfig.js";
import { clearSession, getAccessToken, setAccessToken } from "../auth/sessionService.js";

const parse = async (response) => {
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(payload.message || "The request could not be completed.");
    error.status = response.status;
    throw error;
  }
  return payload.data;
};

const refreshAccessToken = async () => {
  const response = await fetch(`${API_BASE_URL}/auth/refresh`, {
    method: "POST",
    credentials: "include",
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok || !payload.data?.accessToken) throw new Error("Your session has expired.");
  setAccessToken(payload.data.accessToken);
};

export const apiClient = async (path, options = {}, retried = false) => {
  const token = getAccessToken();
  const headers = new Headers(options.headers || {});
  if (token) headers.set("Authorization", `Bearer ${token}`);
  if (options.body && !headers.has("Content-Type")) headers.set("Content-Type", "application/json");
  const response = await fetch(`${API_BASE_URL}${path}`, { ...options, headers, credentials: "include" });
  if (response.status === 401 && !retried && !path.startsWith("/auth/")) {
    try {
      await refreshAccessToken();
      return apiClient(path, options, true);
    } catch (error) {
      clearSession();
      error.status = 401;
      throw error;
    }
  }
  return parse(response);
};

export const api = {
  get: (path) => apiClient(path),
  post: (path, body) => apiClient(path, { method: "POST", body: JSON.stringify(body) }),
  patch: (path, body) => apiClient(path, { method: "PATCH", body: JSON.stringify(body) }),
  delete: (path) => apiClient(path, { method: "DELETE" }),
};
