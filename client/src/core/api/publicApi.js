const baseUrl = import.meta.env.VITE_API_URL || "http://localhost:5000/api/v1";

const request = async (path) => {
  const response = await fetch(`${baseUrl}${path}`);
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(payload.message || "This information is currently unavailable.");
  return payload.data;
};

export const publicApi = {
  hospitals: () => request("/public/hospitals"),
  hospital: (id) => request(`/public/hospitals/${id}`),
  departments: () => request("/public/departments"),
  doctors: () => request("/public/doctors"),
  doctor: (id) => request(`/public/doctors/${id}`),
  availability: (id, date) => request(`/public/doctors/${id}/availability?date=${date}`),
  login: async (email, password) => {
    const response = await fetch(`${baseUrl}/auth/login`, { method: "POST", headers: { "Content-Type": "application/json" }, credentials: "include", body: JSON.stringify({ email, password }) });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(payload.message || "Sign in was unsuccessful.");
    return payload.data;
  },
};
