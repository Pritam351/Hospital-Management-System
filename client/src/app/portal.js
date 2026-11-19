import { dashboardLayout } from "../components/layout/DashboardLayout.js";
import { dataTable } from "../components/common/Table.js";
import { loader } from "../components/common/Loader.js";
import { searchBar } from "../components/common/SearchBar.js";
import { showToast } from "../components/common/Toast.js";
import { field } from "../components/forms/FormField.js";
import { api } from "../core/api/apiClient.js";
import { currentUser, signIn, signOut } from "../core/auth/authService.js";
import { clearSession, getSessionUser } from "../core/auth/sessionService.js";
import { navigationFor } from "../config/rolesConfig.js";

const app = document.querySelector("#app");
const esc = (value = "") => String(value).replace(/[&<>"]/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[char]);
const moduleConfig = {
  hospitals: { title: "Hospitals", path: "/hospitals", key: "hospitals", roles: ["SUPER_ADMIN"], columns: [["name", "Hospital"], ["code", "Code"], ["status", "Status", true], ["isActive", "Active", true]], form: [["name", "Hospital name", true], ["code", "Hospital code", true], ["email", "Email", true, "email"], ["phone", "Phone", true]] },
  users: { title: "Users", path: "/users", key: "users", roles: ["SUPER_ADMIN", "HOSPITAL_ADMIN"], columns: [["name", "Name"], ["email", "Email"], ["role", "Role", true], ["isActive", "Active", true]] },
  departments: { title: "Departments", path: "/departments", key: "departments", roles: ["HOSPITAL_ADMIN"], columns: [["name", "Department"], ["code", "Code"], ["description", "Description"], ["isActive", "Active", true]], form: [["name", "Name", true], ["code", "Code", true], ["description", "Description", false, "textarea"]] },
  doctors: { title: "Doctors", path: "/doctors", key: "doctors", roles: ["HOSPITAL_ADMIN", "DOCTOR", "NURSE", "RECEPTIONIST"], columns: [["userId.name", "Doctor"], ["specialisation", "Specialisation"], ["registrationNumber", "Registration"], ["approvalStatus", "Approval", true], ["isActive", "Active", true]] },
  staff: { title: "Staff", path: "/staff", key: "staff", roles: ["HOSPITAL_ADMIN"], columns: [["userId.name", "Name"], ["employeeId", "Employee ID"], ["designation", "Designation"], ["isActive", "Active", true]] },
  patients: { title: "Patients", path: "/patients", key: "patients", roles: ["HOSPITAL_ADMIN", "RECEPTIONIST", "DOCTOR", "NURSE"], columns: [["mrn", "MRN"], ["firstName", "First name"], ["lastName", "Last name"], ["phone", "Phone"], ["isActive", "Active", true]], form: [["firstName", "First name", true], ["lastName", "Last name"], ["phone", "Phone", true], ["dateOfBirth", "Date of birth", false, "date"], ["gender", "Gender"]] },
  appointments: { title: "Appointments", path: "/appointments", key: "appointments", roles: ["HOSPITAL_ADMIN", "RECEPTIONIST", "DOCTOR", "NURSE"], columns: [["patientId.mrn", "MRN"], ["patientId.firstName", "Patient"], ["startAt", "Start"], ["status", "Status", true]] },
  encounters: { title: "Encounters", path: "/encounters", key: "encounters", roles: ["HOSPITAL_ADMIN", "DOCTOR", "NURSE"], columns: [["status", "Status", true], ["createdAt", "Created"], ["chiefComplaint", "Chief complaint"]] },
  prescriptions: { title: "Prescriptions", path: "/prescriptions", key: "prescriptions", roles: ["HOSPITAL_ADMIN", "DOCTOR", "PHARMACIST"], columns: [["status", "Status", true], ["createdAt", "Created"], ["notes", "Notes"]] },
  laboratory: { title: "Laboratory orders", path: "/laboratory/orders", key: "orders", roles: ["HOSPITAL_ADMIN", "DOCTOR", "NURSE", "RECEPTIONIST", "LAB_TECHNICIAN"], columns: [["orderNumber", "Order"], ["status", "Status", true], ["priority", "Priority", true], ["createdAt", "Created"]] },
  pharmacy: { title: "Medicine inventory", path: "/pharmacy/medicines", key: "medicines", roles: ["HOSPITAL_ADMIN", "PHARMACIST", "DOCTOR", "NURSE"], columns: [["name", "Medicine"], ["strength", "Strength"], ["unit", "Unit"], ["isActive", "Active", true]], form: [["name", "Medicine name", true], ["strength", "Strength", true], ["dosageForm", "Dosage form", true], ["unit", "Unit", true], ["manufacturer", "Manufacturer"], ["genericName", "Generic name"]] },
  billing: { title: "Invoices", path: "/billing/invoices", key: "invoices", roles: ["HOSPITAL_ADMIN", "ACCOUNTANT", "RECEPTIONIST"], columns: [["invoiceNumber", "Invoice"], ["status", "Status", true], ["totalAmount", "Total"], ["outstandingBalance", "Outstanding"]] },
  payments: { title: "Payments", path: "/billing/invoices", key: "invoices", roles: ["ACCOUNTANT"], columns: [["invoiceNumber", "Invoice"], ["paidAmount", "Paid"], ["outstandingBalance", "Outstanding"], ["status", "Status", true]] },
};

const valueAt = (row, path) => path.split(".").reduce((value, key) => value?.[key], row);
const normalise = (row, columns) => Object.fromEntries(columns.map(([key]) => [key, valueAt(row, key)]));
const noAccess = () => '<section class="admin-state state-error"><h2>Access restricted</h2><p>Your assigned role does not have access to this module.</p></section>';
const pageHeading = (title, description, action = "") => `<section class="page-heading"><div><h2>${esc(title)}</h2><p>${esc(description)}</p></div>${action}</section>`;
const dashboardCopy = {
  SUPER_ADMIN: ["Platform overview", "Review platform-level hospitals and permitted user accounts."],
  HOSPITAL_ADMIN: ["Hospital overview", "Review live operational lists for your hospital only."],
  RECEPTIONIST: ["Reception", "Register patients and manage appointment activity."],
  DOCTOR: ["Clinical workspace", "Review your appointments and permitted clinical workflows."],
  NURSE: ["Nursing workspace", "Review assigned operational and care-support workflows."],
  LAB_TECHNICIAN: ["Laboratory", "Review laboratory orders and laboratory workflow activity."],
  PHARMACIST: ["Pharmacy", "Review inventory and prescription fulfilment activity."],
  ACCOUNTANT: ["Billing", "Review invoices, balances and recorded payment activity."],
};

const overview = async (user) => {
  const allowed = navigationFor(user.role).filter(([route]) => route !== "overview").map(([route]) => route).filter((route) => moduleConfig[route]);
  const result = await Promise.all(allowed.slice(0, 4).map(async (route) => {
    const config = moduleConfig[route];
    try { const data = await api.get(config.path); return { label: config.title, value: (data[config.key] || []).length }; } catch { return { label: config.title, value: "—" }; }
  }));
  const [title, description] = dashboardCopy[user.role] || ["Overview", "Review your permitted operational workflows."];
  return `${pageHeading(title, description)}<section class="metric-grid">${result.map((item) => `<article class="metric"><span>${esc(item.label)}</span><strong>${item.value}</strong></article>`).join("")}</section><section class="admin-note"><h3>Use the navigation to continue</h3><p>Only modules authorized for your current role are shown. Counts are not displayed when a service is unavailable.</p></section>`;
};

const renderModule = (config, rows) => {
  const columns = config.columns.map(([key, label, status]) => ({ key, label, status }));
  const flatRows = rows.map((row) => normalise(row, config.columns));
  const form = config.form ? `<details class="create-panel"><summary>Add ${config.title.slice(0, -1)}</summary><form data-create-module="${config.title}" class="admin-form">${config.form.map(([name, label, required, type]) => field({ name, label, required, type })).join("")}<div class="form-actions"><button class="admin-button primary">Save</button></div></form></details>` : "";
  return `${pageHeading(config.title, "Search and review records permitted for your role.")}${form}<section class="data-panel">${searchBar(`Search ${config.title.toLowerCase()}`)}<div data-table-content>${dataTable({ columns, rows: flatRows })}</div></section>`;
};

const appointmentForm = (patients, doctors) => `<details class="create-panel"><summary>Book appointment</summary><form data-appointment-form class="admin-form"><label class="admin-field"><span>Patient <b aria-hidden="true">*</b></span><select name="patientId" required><option value="">Select patient</option>${patients.map((patient) => `<option value="${patient._id}">${esc(`${patient.mrn} — ${patient.firstName} ${patient.lastName || ""}`)}</option>`).join("")}</select></label><label class="admin-field"><span>Doctor <b aria-hidden="true">*</b></span><select name="doctorId" required><option value="">Select approved doctor</option>${doctors.filter((doctor) => doctor.isActive && doctor.approvalStatus === "APPROVED").map((doctor) => `<option value="${doctor._id}">${esc(`${doctor.userId?.name || "Doctor"} — ${doctor.specialisation}`)}</option>`).join("")}</select></label>${field({ name: "startAt", label: "Appointment start", type: "datetime-local", required: true })}${field({ name: "reason", label: "Reason for visit", type: "textarea" })}<div class="form-actions"><button class="admin-button primary">Book appointment</button></div></form></details>`;

const bindAppointmentForm = () => document.querySelector("[data-appointment-form]")?.addEventListener("submit", async (event) => {
  event.preventDefault();
  const data = Object.fromEntries(new FormData(event.currentTarget));
  data.startAt = new Date(data.startAt).toISOString();
  try {
    await api.post("/appointments", data);
    showToast("Appointment booked.");
    route();
  } catch (error) { showToast(error.message, "error"); }
});

const bindModule = (config, rows) => {
  const search = document.querySelector("[data-table-search]");
  const content = document.querySelector("[data-table-content]");
  const columns = config.columns.map(([key, label, status]) => ({ key, label, status }));
  const render = (items) => { content.innerHTML = dataTable({ columns, rows: items.map((row) => normalise(row, config.columns)) }); };
  search?.addEventListener("input", () => {
    const term = search.value.trim().toLowerCase();
    render(rows.filter((row) => JSON.stringify(row).toLowerCase().includes(term)));
  });
  document.querySelector("[data-create-module]")?.addEventListener("submit", async (event) => {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.currentTarget));
    try {
      await api.post(config.path, data);
      showToast(`${config.title.slice(0, -1)} saved.`);
      route();
    } catch (error) { showToast(error.message, "error"); }
  });
};

const loginView = () => `<main class="auth-page"><section class="auth-panel"><a class="admin-brand" href="/"><span>+</span><strong>MEDCORE<small>HOSPITAL SYSTEM</small></strong></a><h1>Sign in</h1><p>Use your hospital-issued account to access operational tools.</p><form data-login class="admin-form"><label class="admin-field"><span>Email</span><input type="email" name="email" required autocomplete="email"></label><label class="admin-field"><span>Password</span><input type="password" name="password" required autocomplete="current-password"></label><p class="field-error" data-login-error></p><button class="admin-button primary">Sign in</button></form></section></main>`;
const bindLogin = () => document.querySelector("[data-login]")?.addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = new FormData(event.currentTarget);
  const error = document.querySelector("[data-login-error]");
  error.textContent = "";
  try { await signIn(form.get("email"), form.get("password")); history.replaceState({}, "", "/app/overview"); route(); }
  catch (issue) { error.textContent = issue.message; }
});

const bindShell = () => {
  document.querySelector("[data-sidebar-toggle]")?.addEventListener("click", () => document.querySelector(".admin-shell")?.classList.toggle("sidebar-open"));
  document.querySelector("[data-sign-out]")?.addEventListener("click", async () => { await signOut(); history.pushState({}, "", "/login"); route(); });
  document.querySelectorAll("[data-admin-link]").forEach((link) => link.addEventListener("click", (event) => { event.preventDefault(); history.pushState({}, "", link.getAttribute("href")); route(); }));
};

export const route = async () => {
  const path = location.pathname;
  if (path === "/login") { app.innerHTML = loginView(); bindLogin(); return; }
  if (!path.startsWith("/app")) return false;
  let user = getSessionUser();
  if (!user) { app.innerHTML = loginView(); bindLogin(); return true; }
  try { user = await currentUser(); } catch (error) { if (error.status === 401) { clearSession(); app.innerHTML = loginView(); bindLogin(); return true; } }
  const section = path.split("/")[2] || "overview";
  const navigation = navigationFor(user.role).map(([routeName]) => routeName);
  if (!navigation.includes(section)) { app.innerHTML = dashboardLayout(user, section, "Access restricted", noAccess()); bindShell(); return true; }
  const config = moduleConfig[section];
  if (section === "overview") {
    app.innerHTML = dashboardLayout(user, section, "Overview", loader("Loading operational data"));
    bindShell();
    try { document.querySelector(".admin-main").innerHTML = await overview(user); } catch { document.querySelector(".admin-main").innerHTML = '<section class="admin-state state-error"><h2>Overview unavailable</h2><p>Please retry after checking the connection.</p></section>'; }
    return true;
  }
  app.innerHTML = dashboardLayout(user, section, config.title, loader(`Loading ${config.title.toLowerCase()}`));
  bindShell();
  try {
    const data = await api.get(config.path);
    let workflow = "";
    if (section === "appointments" && ["HOSPITAL_ADMIN", "RECEPTIONIST"].includes(user.role)) {
      const [patients, doctors] = await Promise.all([api.get("/patients"), api.get("/doctors")]);
      workflow = appointmentForm(patients.patients || [], doctors.doctors || []);
    }
    document.querySelector(".admin-main").innerHTML = `${workflow}${renderModule(config, data[config.key] || [])}`;
    bindModule(config, data[config.key] || []);
    bindAppointmentForm();
  } catch (error) {
    document.querySelector(".admin-main").innerHTML = `<section class="admin-state state-error"><h2>${esc(config.title)} unavailable</h2><p>${esc(error.message)}</p><button class="admin-button secondary" data-retry>Retry</button></section>`;
    document.querySelector("[data-retry]")?.addEventListener("click", route);
  }
  return true;
};
