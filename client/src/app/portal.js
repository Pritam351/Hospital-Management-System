import { dashboardLayout } from "../components/layout/DashboardLayout.js";
import { closeSidebar, initSidebarController } from "../components/layout/Sidebar.js";
import { dataTable } from "../components/common/Table.js";
import { loader } from "../components/common/Loader.js";
import { searchBar } from "../components/common/SearchBar.js";
import { showToast, toastRegion } from "../components/common/Toast.js";
import { field } from "../components/forms/FormField.js";
import { api } from "../core/api/apiClient.js";
import { currentUser, signIn, signOut } from "../core/auth/authService.js";
import { clearSession, getSessionUser } from "../core/auth/sessionService.js";
import { navigationFor, roleLabel } from "../config/rolesConfig.js";

// Specialized workflow modules
import { renderHospitalProfile, bindHospitalProfile } from "../modules/hospital/hospitalProfile.js";
import { renderDepartmentsView, bindDepartmentsView } from "../modules/departments/departmentManagement.js";
import { renderDoctorsView, bindDoctorsView } from "../modules/doctors/doctorManagement.js";
import { renderStaffView, bindStaffView } from "../modules/staff/staffManagement.js";
import { renderScheduleView, bindScheduleView } from "../modules/schedules/scheduleManagement.js";
import { renderAppointmentsView, bindAppointmentsView } from "../modules/appointments/appointmentManagement.js";
import { renderPatientsView, bindPatientsView } from "../modules/patients/patientManagement.js";
import { renderWaitingQueueView, bindWaitingQueueView } from "../modules/queue/waitingQueue.js";
import { renderDoctorDashboard, bindDoctorDashboard } from "../modules/doctorWorkspace/doctorDashboard.js";
import { renderPrescriptionsView, bindPrescriptionsView } from "../modules/prescriptions/prescriptionManagement.js";
import { renderLabTechnicianDashboard, bindLabTechnicianDashboard } from "../modules/laboratory/labTechnicianDashboard.js";
import { renderDoctorLabDashboard, bindDoctorLabDashboard } from "../modules/laboratory/doctorLabDashboard.js";
import { renderPharmacistDashboard, bindPharmacistDashboard } from "../modules/pharmacy/pharmacistDashboard.js";
import { renderHospitalAdminPharmacy, bindHospitalAdminPharmacy } from "../modules/pharmacy/stockReceiving.js";
import { renderBillingDashboard, bindBillingDashboard } from "../modules/billing/billingDashboard.js";
import {
  renderSuperAdminDashboard,
  bindSuperAdminDashboard,
  fetchPlatformAnalytics,
} from "../modules/superAdmin/superAdminDashboard.js";
import {
  renderHospitalsList,
  bindHospitalsList,
  fetchHospitalsList,
  renderHospitalDetails,
  bindHospitalDetails,
  fetchHospitalOverview,
} from "../modules/superAdmin/hospitalManagement.js";
import {
  renderUsersDirectory,
  bindUsersDirectory,
  fetchUsersDirectory,
} from "../modules/superAdmin/usersDirectory.js";
import {
  renderFinancialOverview,
  bindFinancialOverview,
  fetchFinancialOverview,
} from "../modules/superAdmin/financialOverview.js";
import {
  renderHospitalAnalyticsDashboard,
  bindHospitalAnalyticsDashboard,
  fetchHospitalAnalytics,
} from "../modules/analytics/hospitalAnalytics.js";
import {
  renderAccountantAnalyticsDashboard,
  bindAccountantAnalyticsDashboard,
  fetchAccountantAnalytics,
} from "../modules/analytics/accountantAnalytics.js";

const app = document.querySelector("#app");
const esc = (value = "") => String(value ?? "").replace(/[&<>"]/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[char]);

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
  HOSPITAL_ADMIN: ["Hospital Administration Overview", "Monitor your hospital's operational capacity, staff accreditation and department activity."],
  RECEPTIONIST: ["Reception & Front Desk", "Register incoming patients, coordinate appointments and oversee the waiting lobby."],
  DOCTOR: ["Clinical workspace", "Review your appointments and permitted clinical workflows."],
  NURSE: ["Nursing workspace", "Review assigned operational and care-support workflows."],
  LAB_TECHNICIAN: ["Laboratory", "Review laboratory orders and laboratory workflow activity."],
  PHARMACIST: ["Pharmacy", "Review inventory and prescription fulfilment activity."],
  ACCOUNTANT: ["Billing", "Review invoices, balances and recorded payment activity."],
};

const overview = async (user) => {
  const [title, description] = dashboardCopy[user.role] || ["Overview", "Review your permitted operational workflows."];
  const todayStr = new Date().toISOString().slice(0, 10);

  if (user.role === "SUPER_ADMIN") {
    const data = await fetchPlatformAnalytics({ months: "6", startDate: "", endDate: "" });
    return renderSuperAdminDashboard(data, { months: "6", startDate: "", endDate: "" });
  }

  if (user.role === "DOCTOR") {
    let appts = [];
    try {
      const res = await api.get("/appointments");
      appts = res.appointments || [];
    } catch {
      // Fallback gracefully
    }
    return renderDoctorDashboard(appts, user);
  }

  if (user.role === "HOSPITAL_ADMIN") {
    let deptCount = "—", docCount = "—", staffCount = "—", apptCount = "—";
    try {
      const [d, doc, st, appts] = await Promise.all([
        api.get("/departments").catch(() => ({ departments: [] })),
        api.get("/doctors").catch(() => ({ doctors: [] })),
        api.get("/staff").catch(() => ({ staff: [] })),
        api.get(`/appointments?date=${todayStr}`).catch(() => ({ appointments: [] })),
      ]);
      deptCount = (d.departments || []).length;
      docCount = (doc.doctors || []).length;
      staffCount = (st.staff || []).length;
      apptCount = (appts.appointments || []).length;
    } catch {
      // Fallback gracefully
    }

    return `
      ${pageHeading(title, description)}
      <section class="metric-grid">
        <article class="metric">
          <span>Active Departments</span>
          <strong>${deptCount}</strong>
        </article>
        <article class="metric">
          <span>Medical Doctors</span>
          <strong>${docCount}</strong>
        </article>
        <article class="metric">
          <span>Hospital Staff</span>
          <strong>${staffCount}</strong>
        </article>
        <article class="metric">
          <span>Today's Appointments</span>
          <strong>${apptCount}</strong>
        </article>
      </section>

      <div class="card-grid">
        <article class="profile-card">
          <h3>Hospital Administrative Shortcuts</h3>
          <p style="color:var(--muted);font-size:13px;margin:0 0 16px;">Direct access to core administrative functions for this hospital tenant.</p>
          <div style="display:flex;flex-wrap:wrap;gap:10px;">
            <a href="/app/hospital" data-admin-link class="admin-button primary" style="text-decoration:none;display:inline-flex;align-items:center;">Hospital Profile</a>
            <a href="/app/departments" data-admin-link class="admin-button secondary" style="text-decoration:none;display:inline-flex;align-items:center;">Departments</a>
            <a href="/app/doctors" data-admin-link class="admin-button secondary" style="text-decoration:none;display:inline-flex;align-items:center;">Doctors</a>
            <a href="/app/staff" data-admin-link class="admin-button secondary" style="text-decoration:none;display:inline-flex;align-items:center;">Staff</a>
            <a href="/app/schedules" data-admin-link class="admin-button secondary" style="text-decoration:none;display:inline-flex;align-items:center;">Doctor Schedules</a>
          </div>
        </article>

        <article class="profile-card">
          <h3>Tenant Isolation & Security Notice</h3>
          <p style="color:var(--muted);font-size:13px;margin:0 0 8px;">
            You are operating under Hospital Administrator scope. Data visibility is strictly confined to your registered hospital (<code>${esc(user.hospitalId || "Assigned tenant")}</code>).
          </p>
          <p style="color:var(--muted);font-size:13px;margin:0;">
            Platform-level actions such as creating Super Admin accounts or cross-tenant inspection are strictly rejected by the backend security policies.
          </p>
        </article>
      </div>
    `;
  }

  if (user.role === "RECEPTIONIST") {
    let patientCount = "—", todayCount = "—", waitingCount = "—", checkedCount = "—";
    try {
      const [pat, appts] = await Promise.all([
        api.get("/patients").catch(() => ({ patients: [] })),
        api.get(`/appointments?date=${todayStr}`).catch(() => ({ appointments: [] })),
      ]);
      const apptList = appts.appointments || [];
      patientCount = (pat.patients || []).length;
      todayCount = apptList.length;
      waitingCount = apptList.filter((a) => a.status === "CHECKED_IN").length;
      checkedCount = apptList.filter((a) => a.status === "COMPLETED").length;
    } catch {
      // Fallback gracefully
    }

    return `
      ${pageHeading(title, description)}
      <section class="metric-grid">
        <article class="metric">
          <span>Registered Patients</span>
          <strong>${patientCount}</strong>
        </article>
        <article class="metric">
          <span>Today's Total Visits</span>
          <strong>${todayCount}</strong>
        </article>
        <article class="metric" style="border-left:3px solid var(--warning);">
          <span style="color:var(--warning);font-weight:600;">Waiting in Lobby</span>
          <strong style="color:var(--warning);">${waitingCount}</strong>
        </article>
        <article class="metric" style="border-left:3px solid var(--success);">
          <span style="color:var(--success);font-weight:600;">Completed Visits</span>
          <strong style="color:var(--success);">${checkedCount}</strong>
        </article>
      </section>

      <div class="card-grid">
        <article class="profile-card">
          <h3>Reception Quick Actions</h3>
          <p style="color:var(--muted);font-size:13px;margin:0 0 16px;">Core front-desk operations for welcoming patients and scheduling consultations.</p>
          <div style="display:flex;flex-wrap:wrap;gap:10px;">
            <a href="/app/patients" data-admin-link class="admin-button primary" style="text-decoration:none;display:inline-flex;align-items:center;">Register / Search Patients</a>
            <a href="/app/appointments" data-admin-link class="admin-button secondary" style="text-decoration:none;display:inline-flex;align-items:center;">Book / View Appointments</a>
            <a href="/app/queue" data-admin-link class="admin-button secondary" style="text-decoration:none;display:inline-flex;align-items:center;">Waiting Queue</a>
          </div>
        </article>

        <article class="profile-card">
          <h3>Reception Operational Protocol</h3>
          <p style="color:var(--muted);font-size:13px;margin:0 0 8px;">
            1. Look up patient by MRN or phone number before creating a duplicate record.<br />
            2. When an existing patient arrives, click <strong>Check-in</strong> to place them in the waiting queue.<br />
            3. Use the doctor availability slot checker when booking to prevent conflicting bookings.
          </p>
        </article>
      </div>
    `;
  }

  // Generic fallback overview
  const allowed = navigationFor(user.role).filter(([route]) => route !== "overview").map(([route]) => route).filter((route) => moduleConfig[route]);
  const result = await Promise.all(allowed.slice(0, 4).map(async (route) => {
    const config = moduleConfig[route];
    try { const data = await api.get(config.path); return { label: config.title, value: (data[config.key] || []).length }; } catch { return { label: config.title, value: "—" }; }
  }));
  return `${pageHeading(title, description)}<section class="metric-grid">${result.map((item) => `<article class="metric"><span>${esc(item.label)}</span><strong>${item.value}</strong></article>`).join("")}</section><section class="admin-note"><h3>Use the navigation to continue</h3><p>Only modules authorized for your current role are shown. Counts are not displayed when a service is unavailable.</p></section>`;
};

const renderModule = (config, rows) => {
  const columns = config.columns.map(([key, label, status]) => ({ key, label, status }));
  const flatRows = rows.map((row) => normalise(row, config.columns));
  const form = config.form ? `<details class="create-panel"><summary>Add ${config.title.slice(0, -1)}</summary><form data-create-module="${config.title}" class="admin-form">${config.form.map(([name, label, required, type]) => field({ name, label, required, type })).join("")}<div class="form-actions"><button class="admin-button primary">Save</button></div></form></details>` : "";
  return `${pageHeading(config.title, "Search and review records permitted for your role.")}${form}<section class="data-panel">${searchBar(`Search ${config.title.toLowerCase()}`)}<div data-table-content>${dataTable({ columns, rows: flatRows })}</div></section>`;
};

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

const loginView = () => `<main class="auth-page"><section class="auth-panel"><a class="admin-brand" href="/" data-link><span>+</span><strong>MEDCORE<small>HOSPITAL SYSTEM</small></strong></a><h1>Sign in</h1><p>Use your hospital-issued account to access operational tools.</p><form data-login class="admin-form"><label class="admin-field"><span>Email</span><input type="email" name="email" required autocomplete="email"></label><label class="admin-field"><span>Password</span><input type="password" name="password" required autocomplete="current-password"></label><p class="field-error" data-login-error></p><button class="admin-button primary">Sign in</button></form></section></main>${toastRegion()}`;

const bindLogin = () => {
  document.querySelector("[data-login]")?.addEventListener("submit", async (event) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const error = document.querySelector("[data-login-error]");
    if (error) error.textContent = "";
    try {
      const user = await signIn(form.get("email"), form.get("password"));
      showToast(`Signed in as ${user.name} (${roleLabel(user.role)})`, "info");
      // PATIENT users go to their own portal; staff users go to /app/overview.
      if (user.role === "PATIENT") {
        history.pushState({}, "", "/patient/overview");
        window.dispatchEvent(new PopStateEvent("popstate"));
      } else {
        history.pushState({}, "", "/app/overview");
        await route();
      }
    } catch (issue) {
      if (error) error.textContent = issue.message;
    }
  });
  document.querySelectorAll("[data-link]").forEach((link) => {
    link.addEventListener("click", (event) => {
      const href = link.getAttribute("href");
      if (!href?.startsWith("/")) return;
      event.preventDefault();
      history.pushState({}, "", href);
      window.dispatchEvent(new PopStateEvent("popstate"));
    });
  });
};

const bindShell = () => {
  initSidebarController();
  const shell = document.querySelector(".admin-shell");
  if (!shell || shell.dataset.shellBound === "true") return;
  shell.dataset.shellBound = "true";

  shell.addEventListener("click", async (event) => {
    const signOutBtn = event.target.closest("[data-sign-out]");
    if (signOutBtn) {
      closeSidebar();
      const user = getSessionUser();
      const roleName = user?.role ? roleLabel(user.role) : "User";
      try { await signOut(); } catch (_) { /* session already cleared in finally */ }
      history.pushState({}, "", "/login");
      await route();
      showToast(`Signed out successfully (${roleName})`, "neutral");
      return;
    }

    const adminLink = event.target.closest("[data-admin-link]");
    if (adminLink) {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
      event.preventDefault();
      closeSidebar();
      history.pushState({}, "", adminLink.getAttribute("href"));
      route();
    }
  });
};

export const route = async () => {
  closeSidebar();
  const path = location.pathname;
  if (path === "/login") {
    const user = getSessionUser();
    if (user?.role === "PATIENT") {
      history.replaceState({}, "", "/patient/overview");
      window.dispatchEvent(new PopStateEvent("popstate"));
      return true;
    }
    app.innerHTML = loginView();
    bindLogin();
    return;
  }
  if (!path.startsWith("/app")) return false;

  let user = getSessionUser();
  if (!user) { app.innerHTML = loginView(); bindLogin(); return true; }

  try {
    user = await currentUser();
  } catch (error) {
    clearSession();
    app.innerHTML = loginView();
    bindLogin();
    if (error?.status === 401) {
      showToast("Session expired. Please sign in again.", "warning");
    } else {
      showToast("Session could not be verified. Please sign in.", "warning");
    }
    return true;
  }

  // PATIENT users must use the patient portal, not the staff portal.
  if (user.role === "PATIENT") {
    history.replaceState({}, "", "/patient/overview");
    window.dispatchEvent(new PopStateEvent("popstate"));
    return true;
  }

  const section = path.split("/")[2] || "overview";
  const navigation = navigationFor(user.role).map(([routeName]) => routeName);

  if (!navigation.includes(section)) {
    app.innerHTML = dashboardLayout(user, section, "Access restricted", noAccess());
    bindShell();
    return true;
  }

  // 1. Overview
  if (section === "overview") {
    app.innerHTML = dashboardLayout(user, section, "Overview", loader("Loading operational data"));
    bindShell();
    try {
      if (user.role === "SUPER_ADMIN") {
        let saFilters = { months: "6", startDate: "", endDate: "" };
        const loadSaOverview = async (nextFilters) => {
          saFilters = nextFilters;
          const main = document.querySelector(".admin-main");
          main.innerHTML = loader("Loading platform analytics");
          const data = await fetchPlatformAnalytics(saFilters);
          main.innerHTML = renderSuperAdminDashboard(data, saFilters);
          bindSuperAdminDashboard(loadSaOverview);
          bindShell();
        };
        await loadSaOverview(saFilters);
        return true;
      }
      if (user.role === "HOSPITAL_ADMIN") {
        let hospFilters = { months: "6", startDate: "", endDate: "" };
        const loadHospOverview = async (nextFilters) => {
          hospFilters = nextFilters;
          const main = document.querySelector(".admin-main");
          main.innerHTML = loader("Loading hospital analytics");
          try {
            const data = await fetchHospitalAnalytics(hospFilters);
            main.innerHTML = renderHospitalAnalyticsDashboard(data, user, hospFilters);
            bindHospitalAnalyticsDashboard(loadHospOverview);
            bindShell();
          } catch (err) {
            main.innerHTML = `<section class="admin-state state-error"><h2>Hospital analytics unavailable</h2><p>${esc(err.message)}</p><button class="admin-button secondary" data-retry>Retry</button></section>`;
            main.querySelector("[data-retry]")?.addEventListener("click", () => loadHospOverview(hospFilters));
          }
        };
        await loadHospOverview(hospFilters);
        return true;
      }
      if (user.role === "DOCTOR") {
        const res = await api.get("/appointments").catch(() => ({ appointments: [] }));
        const appts = res.appointments || [];
        document.querySelector(".admin-main").innerHTML = renderDoctorDashboard(appts, user);
        bindDoctorDashboard(appts, user, () => route());
      } else {
        document.querySelector(".admin-main").innerHTML = await overview(user);
      }
      bindShell();
    } catch {
      document.querySelector(".admin-main").innerHTML = '<section class="admin-state state-error"><h2>Overview unavailable</h2><p>Please retry after checking the connection.</p></section>';
    }
    return true;
  }

  // 1b. Super Admin: Hospitals Management & Hospital Details
  if (section === "hospitals" && user.role === "SUPER_ADMIN") {
    const hospitalId = path.split("/")[3] || null;
    if (hospitalId) {
      app.innerHTML = dashboardLayout(user, section, "Hospital Details", loader("Loading hospital command view"));
      bindShell();
      let activeTab = "overview";
      const loadDetail = async () => {
        try {
          const overviewData = await fetchHospitalOverview(hospitalId);
          const main = document.querySelector(".admin-main");
          const renderTab = (tab) => {
            activeTab = tab;
            main.innerHTML = renderHospitalDetails(overviewData, activeTab);
            bindHospitalDetails(hospitalId, overviewData, activeTab, renderTab, loadDetail);
            bindShell();
          };
          renderTab(activeTab);
        } catch (err) {
          document.querySelector(".admin-main").innerHTML = `<section class="admin-state state-error"><h2>Hospital unavailable</h2><p>${esc(err.message)}</p><a href="/app/hospitals" data-admin-link class="admin-button secondary" style="display:inline-flex;align-items:center;text-decoration:none;">Back to Hospitals</a></section>`;
          bindShell();
        }
      };
      await loadDetail();
      return true;
    }

    app.innerHTML = dashboardLayout(user, section, "Hospitals", loader("Loading hospitals"));
    bindShell();
    let hospFilters = { search: "", status: "", isActive: "", page: 1, limit: 20 };
    const loadHospitals = async (nextFilters) => {
      hospFilters = nextFilters;
      try {
        const data = await fetchHospitalsList(hospFilters);
        const main = document.querySelector(".admin-main");
        main.innerHTML = renderHospitalsList(data, hospFilters);
        bindHospitalsList(hospFilters, loadHospitals);
        bindShell();
      } catch (err) {
        document.querySelector(".admin-main").innerHTML = `<section class="admin-state state-error"><h2>Hospitals unavailable</h2><p>${esc(err.message)}</p><button class="admin-button secondary" data-retry>Retry</button></section>`;
        document.querySelector("[data-retry]")?.addEventListener("click", route);
      }
    };
    await loadHospitals(hospFilters);
    return true;
  }

  // 1c. Super Admin: Users Directory
  if (section === "users" && user.role === "SUPER_ADMIN") {
    app.innerHTML = dashboardLayout(user, section, "Users Directory", loader("Loading users directory"));
    bindShell();
    const urlParams = new URLSearchParams(location.search);
    let userFilters = {
      search: urlParams.get("search") || "",
      hospitalId: urlParams.get("hospitalId") || "",
      role: urlParams.get("role") || "",
      isActive: urlParams.get("isActive") || "",
      page: 1,
      limit: 20,
      viewMode: "grouped",
    };
    let hospitalsCache = [];
    const loadUsers = async (nextFilters) => {
      userFilters = nextFilters;
      try {
        const [usersData, hospData] = await Promise.all([
          fetchUsersDirectory(userFilters),
          hospitalsCache.length ? Promise.resolve({ hospitals: hospitalsCache }) : fetchHospitalsList({ limit: 100 }),
        ]);
        hospitalsCache = hospData.hospitals || [];
        const main = document.querySelector(".admin-main");
        main.innerHTML = renderUsersDirectory(usersData, hospitalsCache, userFilters);
        bindUsersDirectory(userFilters, loadUsers);
        bindShell();
      } catch (err) {
        document.querySelector(".admin-main").innerHTML = `<section class="admin-state state-error"><h2>Users unavailable</h2><p>${esc(err.message)}</p><button class="admin-button secondary" data-retry>Retry</button></section>`;
        document.querySelector("[data-retry]")?.addEventListener("click", route);
      }
    };
    await loadUsers(userFilters);
    return true;
  }

  // 1d. Super Admin: Financial Overview
  if (section === "financials" && user.role === "SUPER_ADMIN") {
    app.innerHTML = dashboardLayout(user, section, "Financial Overview", loader("Loading financial analytics"));
    bindShell();
    let finFilters = { hospitalId: "", months: "6" };
    let hospitalsCache = [];
    const loadFinancials = async (nextFilters) => {
      finFilters = nextFilters;
      try {
        const [finData, hospData] = await Promise.all([
          fetchFinancialOverview(finFilters),
          hospitalsCache.length ? Promise.resolve({ hospitals: hospitalsCache }) : fetchHospitalsList({ limit: 100 }),
        ]);
        hospitalsCache = hospData.hospitals || [];
        const main = document.querySelector(".admin-main");
        main.innerHTML = renderFinancialOverview(finData, hospitalsCache, finFilters);
        bindFinancialOverview(loadFinancials);
        bindShell();
      } catch (err) {
        document.querySelector(".admin-main").innerHTML = `<section class="admin-state state-error"><h2>Financials unavailable</h2><p>${esc(err.message)}</p><button class="admin-button secondary" data-retry>Retry</button></section>`;
        document.querySelector("[data-retry]")?.addEventListener("click", route);
      }
    };
    await loadFinancials(finFilters);
    return true;
  }

  // 2. Hospital Profile (Hospital Admin)
  if (section === "hospital") {
    app.innerHTML = dashboardLayout(user, section, "Hospital Profile", loader("Loading hospital details"));
    bindShell();
    try {
      if (!user.hospitalId) {
        document.querySelector(".admin-main").innerHTML = '<section class="admin-state state-error"><h2>No hospital assigned</h2><p>Your user profile has no assigned hospital tenant.</p></section>';
        return true;
      }
      const res = await api.get(`/hospitals/${user.hospitalId}`);
      document.querySelector(".admin-main").innerHTML = renderHospitalProfile(res.hospital);
      bindHospitalProfile(res.hospital, () => route());
    } catch (err) {
      document.querySelector(".admin-main").innerHTML = `<section class="admin-state state-error"><h2>Hospital profile unavailable</h2><p>${esc(err.message)}</p><button class="admin-button secondary" data-retry>Retry</button></section>`;
      document.querySelector("[data-retry]")?.addEventListener("click", route);
    }
    return true;
  }

  // 3. Departments Management
  if (section === "departments") {
    app.innerHTML = dashboardLayout(user, section, "Departments", loader("Loading departments"));
    bindShell();
    try {
      const res = await api.get("/departments");
      document.querySelector(".admin-main").innerHTML = renderDepartmentsView(res.departments || []);
      bindDepartmentsView(res.departments || [], () => route());
    } catch (err) {
      document.querySelector(".admin-main").innerHTML = `<section class="admin-state state-error"><h2>Departments unavailable</h2><p>${esc(err.message)}</p><button class="admin-button secondary" data-retry>Retry</button></section>`;
      document.querySelector("[data-retry]")?.addEventListener("click", route);
    }
    return true;
  }

  // 4. Doctors Management
  if (section === "doctors") {
    app.innerHTML = dashboardLayout(user, section, "Doctors", loader("Loading doctor directory"));
    bindShell();
    try {
      const [docRes, deptRes] = await Promise.all([
        api.get("/doctors"),
        api.get("/departments").catch(() => ({ departments: [] })),
      ]);
      document.querySelector(".admin-main").innerHTML = renderDoctorsView(docRes.doctors || [], deptRes.departments || [], user.role);
      bindDoctorsView(docRes.doctors || [], deptRes.departments || [], user.role, () => route());
      bindShell();
    } catch (err) {
      document.querySelector(".admin-main").innerHTML = `<section class="admin-state state-error"><h2>Doctors unavailable</h2><p>${esc(err.message)}</p><button class="admin-button secondary" data-retry>Retry</button></section>`;
      document.querySelector("[data-retry]")?.addEventListener("click", route);
    }
    return true;
  }

  // 5. Staff Management
  if (section === "staff") {
    app.innerHTML = dashboardLayout(user, section, "Staff", loader("Loading hospital staff"));
    bindShell();
    try {
      const [staffRes, deptRes] = await Promise.all([
        api.get("/staff"),
        api.get("/departments").catch(() => ({ departments: [] })),
      ]);
      document.querySelector(".admin-main").innerHTML = renderStaffView(staffRes.staff || [], deptRes.departments || []);
      bindStaffView(staffRes.staff || [], deptRes.departments || [], () => route());
    } catch (err) {
      document.querySelector(".admin-main").innerHTML = `<section class="admin-state state-error"><h2>Staff unavailable</h2><p>${esc(err.message)}</p><button class="admin-button secondary" data-retry>Retry</button></section>`;
      document.querySelector("[data-retry]")?.addEventListener("click", route);
    }
    return true;
  }

  // 6. Schedule Management
  if (section === "schedules") {
    app.innerHTML = dashboardLayout(user, section, "Doctor Schedules", loader("Loading schedules"));
    bindShell();
    try {
      const docRes = await api.get("/doctors");
      const urlParams = new URLSearchParams(location.search);
      const selectedDocId = urlParams.get("doctorId");
      document.querySelector(".admin-main").innerHTML = renderScheduleView(docRes.doctors || [], selectedDocId);
      bindScheduleView(docRes.doctors || [], selectedDocId);
    } catch (err) {
      document.querySelector(".admin-main").innerHTML = `<section class="admin-state state-error"><h2>Schedules unavailable</h2><p>${esc(err.message)}</p><button class="admin-button secondary" data-retry>Retry</button></section>`;
      document.querySelector("[data-retry]")?.addEventListener("click", route);
    }
    return true;
  }

  // 7. Appointments Management
  if (section === "appointments") {
    app.innerHTML = dashboardLayout(user, section, "Appointments", loader("Loading appointments"));
    bindShell();
    try {
      const [apptRes, docRes, patRes] = await Promise.all([
        api.get("/appointments"),
        api.get("/doctors").catch(() => ({ doctors: [] })),
        api.get("/patients").catch(() => ({ patients: [] })),
      ]);
      document.querySelector(".admin-main").innerHTML = renderAppointmentsView(apptRes.appointments || [], docRes.doctors || [], patRes.patients || [], user.role);
      bindAppointmentsView(apptRes.appointments || [], docRes.doctors || [], patRes.patients || [], user.role, () => route());
    } catch (err) {
      document.querySelector(".admin-main").innerHTML = `<section class="admin-state state-error"><h2>Appointments unavailable</h2><p>${esc(err.message)}</p><button class="admin-button secondary" data-retry>Retry</button></section>`;
      document.querySelector("[data-retry]")?.addEventListener("click", route);
    }
    return true;
  }

  // 8. Patients Management
  if (section === "patients") {
    app.innerHTML = dashboardLayout(user, section, "Patients", loader("Loading patient records"));
    bindShell();
    try {
      const res = await api.get("/patients");
      document.querySelector(".admin-main").innerHTML = renderPatientsView(res.patients || [], user.role);
      bindPatientsView(res.patients || [], user.role, () => route(), (patient) => {
        history.pushState({}, "", "/app/appointments");
        route();
      });
    } catch (err) {
      document.querySelector(".admin-main").innerHTML = `<section class="admin-state state-error"><h2>Patients unavailable</h2><p>${esc(err.message)}</p><button class="admin-button secondary" data-retry>Retry</button></section>`;
      document.querySelector("[data-retry]")?.addEventListener("click", route);
    }
    return true;
  }

  // 9. Waiting Queue (Receptionist)
  if (section === "queue") {
    app.innerHTML = dashboardLayout(user, section, "Waiting Queue", loader("Loading today's queue"));
    bindShell();
    try {
      const todayStr = new Date().toISOString().slice(0, 10);
      const apptRes = await api.get(`/appointments?date=${todayStr}`);
      document.querySelector(".admin-main").innerHTML = renderWaitingQueueView(apptRes.appointments || [], user.role);
      bindWaitingQueueView(() => route());
    } catch (err) {
      document.querySelector(".admin-main").innerHTML = `<section class="admin-state state-error"><h2>Queue unavailable</h2><p>${esc(err.message)}</p><button class="admin-button secondary" data-retry>Retry</button></section>`;
      document.querySelector("[data-retry]")?.addEventListener("click", route);
    }
    return true;
  }

  // 10. Encounters & Consultations (Doctor Workspace)
  if (section === "encounters") {
    app.innerHTML = dashboardLayout(user, section, "Clinical Consultations", loader("Loading clinical encounters"));
    bindShell();
    try {
      const apptRes = await api.get("/appointments");
      document.querySelector(".admin-main").innerHTML = renderDoctorDashboard(apptRes.appointments || [], user);
      bindDoctorDashboard(apptRes.appointments || [], user, () => route());
    } catch (err) {
      document.querySelector(".admin-main").innerHTML = `<section class="admin-state state-error"><h2>Encounters unavailable</h2><p>${esc(err.message)}</p><button class="admin-button secondary" data-retry>Retry</button></section>`;
      document.querySelector("[data-retry]")?.addEventListener("click", route);
    }
    return true;
  }

  // 11. Prescriptions Management
  if (section === "prescriptions") {
    app.innerHTML = dashboardLayout(user, section, "Prescriptions", loader("Loading prescriptions"));
    bindShell();
    try {
      const res = await api.get("/prescriptions");
      document.querySelector(".admin-main").innerHTML = renderPrescriptionsView(res.prescriptions || [], user.role);
      bindPrescriptionsView(res.prescriptions || [], user.role, () => route());
    } catch (err) {
      document.querySelector(".admin-main").innerHTML = `<section class="admin-state state-error"><h2>Prescriptions unavailable</h2><p>${esc(err.message)}</p><button class="admin-button secondary" data-retry>Retry</button></section>`;
      document.querySelector("[data-retry]")?.addEventListener("click", route);
    }
    return true;
  }

  // 12. Laboratory — dedicated dashboard for LAB_TECHNICIAN; order list for other roles
  if (section === "laboratory") {
    app.innerHTML = dashboardLayout(user, section, "Laboratory", loader("Loading laboratory workspace"));
    bindShell();
    try {
      const ordersRes = await api.get("/laboratory/orders");
      const orders = ordersRes.orders || [];
      if (user.role === "LAB_TECHNICIAN") {
        document.querySelector(".admin-main").innerHTML = renderLabTechnicianDashboard(orders);
        bindLabTechnicianDashboard(orders, () => route());
      } else if (user.role === "DOCTOR" || user.role === "NURSE") {
        // Doctors and nurses: custom dashboard with View Report button for released orders
        document.querySelector(".admin-main").innerHTML = renderDoctorLabDashboard(orders);
        bindDoctorLabDashboard(orders, () => route());
      } else {
        // Admins, receptionists: show order list using existing generic renderer
        const config = moduleConfig["laboratory"];
        document.querySelector(".admin-main").innerHTML = renderModule(config, orders);
        bindModule(config, orders);
      }
    } catch (err) {
      document.querySelector(".admin-main").innerHTML = `<section class="admin-state state-error"><h2>Laboratory unavailable</h2><p>${esc(err.message)}</p><button class="admin-button secondary" data-retry>Retry</button></section>`;
      document.querySelector("[data-retry]")?.addEventListener("click", route);
    }
    return true;
  }

  // 13. Pharmacy — dedicated dispensing workspace for PHARMACIST; catalogue + stock receiving for HOSPITAL_ADMIN; medicine list for others
  if (section === "pharmacy") {
    app.innerHTML = dashboardLayout(user, section, "Pharmacy", loader("Loading pharmacy workspace"));
    bindShell();
    try {
      if (user.role === "PHARMACIST") {
        const [rxRes, batchRes] = await Promise.all([
          api.get("/prescriptions").catch(() => ({ prescriptions: [] })),
          api.get("/pharmacy/batches").catch(() => ({ batches: [] })),
        ]);
        const prescriptions = rxRes.prescriptions || [];
        const batches = batchRes.batches || [];
        document.querySelector(".admin-main").innerHTML = renderPharmacistDashboard(prescriptions, batches);
        bindPharmacistDashboard(prescriptions, batches, () => route());
      } else if (user.role === "HOSPITAL_ADMIN") {
        const [medRes, batchRes] = await Promise.all([
          api.get("/pharmacy/medicines"),
          api.get("/pharmacy/batches").catch(() => ({ batches: [] })),
        ]);
        const medicines = medRes.medicines || [];
        const batches = batchRes.batches || [];
        document.querySelector(".admin-main").innerHTML = renderHospitalAdminPharmacy(medicines, batches);
        bindHospitalAdminPharmacy(() => route());
      } else {
        const config = moduleConfig["pharmacy"];
        const data = await api.get(config.path);
        document.querySelector(".admin-main").innerHTML = renderModule(config, data[config.key] || []);
        bindModule(config, data[config.key] || []);
      }
    } catch (err) {
      document.querySelector(".admin-main").innerHTML = `<section class="admin-state state-error"><h2>Pharmacy unavailable</h2><p>${esc(err.message)}</p><button class="admin-button secondary" data-retry>Retry</button></section>`;
      document.querySelector("[data-retry]")?.addEventListener("click", route);
    }
    return true;
  }

  // 14. Billing — dedicated invoice & payment workspace for ACCOUNTANT and RECEPTIONIST
  if (section === "billing") {
    app.innerHTML = dashboardLayout(user, section, "Billing & Payments", loader("Loading billing workspace"));
    bindShell();
    try {
      const invRes = await api.get("/billing/invoices");
      const invoices = invRes.invoices || [];
      document.querySelector(".admin-main").innerHTML = renderBillingDashboard(invoices, user.role);
      bindBillingDashboard(invoices, user.role, () => route());
    } catch (err) {
      document.querySelector(".admin-main").innerHTML = `<section class="admin-state state-error"><h2>Billing unavailable</h2><p>${esc(err.message)}</p><button class="admin-button secondary" data-retry>Retry</button></section>`;
      document.querySelector("[data-retry]")?.addEventListener("click", route);
    }
    return true;
  }

  // 15. Payments — accountant payment recording (same billing dashboard)
  if (section === "payments") {
    app.innerHTML = dashboardLayout(user, section, "Payments", loader("Loading payment records"));
    bindShell();
    try {
      const invRes = await api.get("/billing/invoices");
      const invoices = invRes.invoices || [];
      document.querySelector(".admin-main").innerHTML = renderBillingDashboard(invoices, user.role);
      bindBillingDashboard(invoices, user.role, () => route());
    } catch (err) {
      document.querySelector(".admin-main").innerHTML = `<section class="admin-state state-error"><h2>Payments unavailable</h2><p>${esc(err.message)}</p><button class="admin-button secondary" data-retry>Retry</button></section>`;
      document.querySelector("[data-retry]")?.addEventListener("click", route);
    }
    return true;
  }

  // 16. Financial Analytics — dedicated analytics workspace for ACCOUNTANT
  if (section === "analytics" && user.role === "ACCOUNTANT") {
    app.innerHTML = dashboardLayout(user, section, "Financial Analytics", loader("Loading financial analytics"));
    bindShell();
    let accFilters = { months: "6", startDate: "", endDate: "" };
    const loadAccAnalytics = async (nextFilters) => {
      accFilters = nextFilters;
      const main = document.querySelector(".admin-main");
      main.innerHTML = loader("Loading financial analytics");
      try {
        const data = await fetchAccountantAnalytics(accFilters);
        main.innerHTML = renderAccountantAnalyticsDashboard(data, accFilters);
        bindAccountantAnalyticsDashboard(loadAccAnalytics);
      } catch (err) {
        main.innerHTML = `<section class="admin-state state-error"><h2>Financial analytics unavailable</h2><p>${esc(err.message)}</p><button class="admin-button secondary" data-retry>Retry</button></section>`;
        main.querySelector("[data-retry]")?.addEventListener("click", () => loadAccAnalytics(accFilters));
      }
    };
    await loadAccAnalytics(accFilters);
    return true;
  }

  // 10. Fallback generic module renderer (Users, Hospitals for Super Admin, etc.)
  const config = moduleConfig[section]; if (!config) {
    app.innerHTML = dashboardLayout(user, section, "Unknown module", noAccess());
    bindShell();
    return true;
  }

  app.innerHTML = dashboardLayout(user, section, config.title, loader(`Loading ${config.title.toLowerCase()}`));
  bindShell();
  try {
    const data = await api.get(config.path);
    document.querySelector(".admin-main").innerHTML = renderModule(config, data[config.key] || []);
    bindModule(config, data[config.key] || []);
  } catch (error) {
    document.querySelector(".admin-main").innerHTML = `<section class="admin-state state-error"><h2>${esc(config.title)} unavailable</h2><p>${esc(error.message)}</p><button class="admin-button secondary" data-retry>Retry</button></section>`;
    document.querySelector("[data-retry]")?.addEventListener("click", route);
  }
  return true;
};
