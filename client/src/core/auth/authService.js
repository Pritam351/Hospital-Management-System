import { API_BASE_URL } from "../../config/apiConfig.js";
import { api } from "../api/apiClient.js";
import { clearSession, setSession } from "./sessionService.js";

const normaliseUser = (user = {}) => ({
  id: user.id || user._id || "",
  name: typeof user.name === "string" && user.name.trim() ? user.name.trim() : "MEDCORE user",
  email: user.email || "",
  role: user.role || "",
  hospitalId: user.hospitalId || null,
});

export const signIn = async (email, password) => {
  const response = await fetch(`${API_BASE_URL}/auth/login`, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(payload.message || "Sign in was unsuccessful.");
  const user = normaliseUser(payload.data?.user);
  setSession({ accessToken: payload.data?.accessToken, user });
  return user;
};

export const currentUser = async () => normaliseUser((await api.get("/auth/me")).user);
export const signOut = async () => {
  try { await api.post("/auth/logout", {}); } finally { clearSession(); }
};
