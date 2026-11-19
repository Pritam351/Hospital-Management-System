const baseUrl = import.meta.env.VITE_API_URL || "http://localhost:5000/api/v1";

const request = async (path) => {
  const response = await fetch(`${baseUrl}${path}`);
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(payload.message || "This information is currently unavailable.");
  return payload.data;
};

export const publicApi = {
  hospitals: () => request("/public/hospitals?limit=50"),
  hospital: (id) => request(`/public/hospitals/${id}`),
  departments: () => request("/public/departments"),
  doctors: (hospitalId = "", departmentId = "") => request(`/public/doctors?${new URLSearchParams({ ...(hospitalId ? { hospitalId } : {}), ...(departmentId ? { departmentId } : {}) })}`),
  doctor: (id) => request(`/public/doctors/${id}`),
  availability: (id, date) => request(`/public/doctors/${id}/availability?date=${date}`),
  book: async (payload) => {
    const response = await fetch(`${baseUrl}/public/appointments`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
    const body = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(body.message || "Appointment request could not be submitted.");
    return body.data;
  },
  login: async (email, password) => {
    const response = await fetch(`${baseUrl}/auth/login`, { method: "POST", headers: { "Content-Type": "application/json" }, credentials: "include", body: JSON.stringify({ email, password }) });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(payload.message || "Sign in was unsuccessful.");
    return payload.data;
  },
};
