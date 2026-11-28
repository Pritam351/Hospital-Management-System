/**
 * Patient Portal Router
 *
 * Handles all /patient/* routes for PATIENT-role users.
 * Uses a separate shell from the staff portal (/app/*) to prevent route overlap.
 *
 * Security:
 *   - Requires a valid authenticated session.
 *   - Requires role === "PATIENT".
 *   - Staff roles cannot enter /patient/* routes.
 *   - PATIENT users cannot enter /app/* routes (enforced in main.js render()).
 */
import { patientLayout } from "../components/layout/PatientLayout.js";
import { closeSidebar, initSidebarController } from "../components/layout/Sidebar.js";
import { loader } from "../components/common/Loader.js";
import { showToast } from "../components/common/Toast.js";
import { api } from "../core/api/apiClient.js";
import { currentUser, signOut } from "../core/auth/authService.js";
import { clearSession, getSessionUser } from "../core/auth/sessionService.js";
import { roleLabel } from "../config/rolesConfig.js";
import { API_BASE_URL } from "../config/apiConfig.js";

import { renderPatientOverview } from "../modules/patientPortal/patientOverview.js";
import { renderPatientProfile, bindPatientProfile } from "../modules/patientPortal/patientProfile.js";
import { renderPatientAppointments, bindPatientAppointments } from "../modules/patientPortal/patientAppointments.js";
import { renderPatientRecords } from "../modules/patientPortal/patientRecords.js";
import { renderPatientPrescriptions } from "../modules/patientPortal/patientPrescriptions.js";
import { renderPatientBilling, bindPatientBilling } from "../modules/patientPortal/patientBilling.js";
import { renderPatientLabReports } from "../modules/patientPortal/patientLaboratory.js";

const app = document.querySelector("#app");

const esc = (value = "") =>
  String(value ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

const errorPanel = (title, message, retry) =>
  `<section class="admin-state state-error">
    <h2>${esc(title)}</h2>
    <p>${esc(message)}</p>
    ${retry ? `<button class="admin-button secondary" data-retry>Retry</button>` : ""}
  </section>`;

const emptyPanel = (title, message) =>
  `<section class="admin-state state-empty">
    <h2>${esc(title)}</h2><p>${esc(message)}</p>
  </section>`;

/** Bind sidebar controller, sign-out and patient navigation links via delegation. */
const bindShell = () => {
  initSidebarController();
  const shell = document.querySelector(".admin-shell");
  if (!shell || shell.dataset.shellBound === "true") return;
  shell.dataset.shellBound = "true";

  shell.addEventListener("click", async (event) => {
    const signOutBtn = event.target.closest("[data-sign-out]");
    if (signOutBtn) {
      closeSidebar();
      await signOut();
      history.pushState({}, "", "/login");
      window.dispatchEvent(new PopStateEvent("popstate"));
      showToast("Signed out successfully", "neutral");
      return;
    }

    const patientLink = event.target.closest("[data-patient-link]");
    if (patientLink) {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
      event.preventDefault();
      const href = patientLink.getAttribute("href");
      if (!href?.startsWith("/")) return;
      closeSidebar();
      history.pushState({}, "", href);
      patientRoute();
    }
  });
};

/** Main patient portal router. */
export const patientRoute = async () => {
  closeSidebar();
  const path = location.pathname;

  // This router only handles /patient/* paths.
  if (!path.startsWith("/patient")) return false;

  const section = path.split("/")[2] || "overview";

  // ── Session check ────────────────────────────────────────────────────────
  let user = getSessionUser();
  if (!user) {
    // No session at all — go to login.
    history.replaceState({}, "", "/login");
    window.dispatchEvent(new PopStateEvent("popstate"));
    return true;
  }

  // Verify token and get fresh user data.
  try {
    user = await currentUser();
  } catch (err) {
    clearSession();
    history.replaceState({}, "", "/login");
    window.dispatchEvent(new PopStateEvent("popstate"));
    if (err?.status === 401) {
      showToast("Session expired. Please sign in again.", "warning");
    }
    return true;
  }

  // ── Role guard ───────────────────────────────────────────────────────────
  // Only PATIENT users can access the patient portal.
  if (user.role !== "PATIENT") {
    history.replaceState({}, "", "/app/overview");
    window.dispatchEvent(new PopStateEvent("popstate"));
    showToast("Access restricted to patients.", "warning");
    return true;
  }

  // ── Route dispatch ───────────────────────────────────────────────────────

  // 1. Overview / Dashboard
  if (section === "overview") {
    app.innerHTML = patientLayout(user, section, "My Health Overview", loader("Loading your health summary"));
    bindShell();
    try {
      const [apptRes, recordRes, rxRes, invoiceRes] = await Promise.allSettled([
        api.get("/appointments"),
        api.get("/medical-records"),
        api.get("/prescriptions"),
        api.get("/billing/invoices"),
      ]);
      const appts = apptRes.status === "fulfilled" ? (apptRes.value?.appointments || []) : [];
      const records = recordRes.status === "fulfilled" ? (recordRes.value?.records || []) : [];
      const prescriptions = rxRes.status === "fulfilled" ? (rxRes.value?.prescriptions || []) : [];
      const invoices = invoiceRes.status === "fulfilled" ? (invoiceRes.value?.invoices || []) : [];

      document.querySelector(".admin-main").innerHTML = renderPatientOverview(
        user, appts, records, prescriptions, invoices
      );
      // Re-bind patient-link clicks in the rendered content.
      document.querySelectorAll("[data-patient-link]").forEach((link) => {
        link.addEventListener("click", (event) => {
          event.preventDefault();
          history.pushState({}, "", link.getAttribute("href"));
          patientRoute();
        });
      });
    } catch (err) {
      document.querySelector(".admin-main").innerHTML = errorPanel("Overview unavailable", err.message, true);
      document.querySelector("[data-retry]")?.addEventListener("click", patientRoute);
    }
    return true;
  }

  // 2. Profile
  if (section === "profile") {
    app.innerHTML = patientLayout(user, section, "My Profile", loader("Loading your profile"));
    bindShell();
    try {
      const res = await api.get("/patients/me");
      document.querySelector(".admin-main").innerHTML = renderPatientProfile(res.patient);
      bindPatientProfile(() => patientRoute());
    } catch (err) {
      document.querySelector(".admin-main").innerHTML = errorPanel("Profile unavailable", err.message, true);
      document.querySelector("[data-retry]")?.addEventListener("click", patientRoute);
    }
    return true;
  }

  // 3. Appointments
  if (section === "appointments") {
    app.innerHTML = patientLayout(user, section, "My Appointments", loader("Loading your appointments"));
    bindShell();
    try {
      const res = await api.get("/appointments");
      document.querySelector(".admin-main").innerHTML = renderPatientAppointments(res.appointments || []);
      bindPatientAppointments(() => patientRoute());
    } catch (err) {
      document.querySelector(".admin-main").innerHTML = errorPanel("Appointments unavailable", err.message, true);
      document.querySelector("[data-retry]")?.addEventListener("click", patientRoute);
    }
    return true;
  }

  // 4. Medical Records
  if (section === "records") {
    app.innerHTML = patientLayout(user, section, "Medical Records", loader("Loading your medical records"));
    bindShell();
    try {
      const res = await api.get("/medical-records");
      document.querySelector(".admin-main").innerHTML = renderPatientRecords(res.records || []);
    } catch (err) {
      document.querySelector(".admin-main").innerHTML = errorPanel("Medical records unavailable", err.message, true);
      document.querySelector("[data-retry]")?.addEventListener("click", patientRoute);
    }
    return true;
  }

  // 5. Prescriptions
  if (section === "prescriptions") {
    app.innerHTML = patientLayout(user, section, "Prescriptions", loader("Loading your prescriptions"));
    bindShell();
    try {
      const res = await api.get("/prescriptions");
      document.querySelector(".admin-main").innerHTML = renderPatientPrescriptions(res.prescriptions || []);
    } catch (err) {
      document.querySelector(".admin-main").innerHTML = errorPanel("Prescriptions unavailable", err.message, true);
      document.querySelector("[data-retry]")?.addEventListener("click", patientRoute);
    }
    return true;
  }

  // 6. Billing & Receipts
  if (section === "billing") {
    app.innerHTML = patientLayout(user, section, "Bills & Invoices", loader("Loading your invoices and receipts"));
    bindShell();
    try {
      const [invRes, rctRes] = await Promise.all([
        api.get("/billing/invoices"),
        api.get("/billing/receipts").catch(() => ({ receipts: [] })),
      ]);
      const invoices = invRes.invoices || [];
      const receipts = rctRes.receipts || [];
      document.querySelector(".admin-main").innerHTML = renderPatientBilling(invoices, receipts);
      bindPatientBilling(receipts);
    } catch (err) {
      document.querySelector(".admin-main").innerHTML = errorPanel("Billing unavailable", err.message, true);
      document.querySelector("[data-retry]")?.addEventListener("click", patientRoute);
    }
    return true;
  }

  // 7. Laboratory Reports
  if (section === "laboratory") {
    app.innerHTML = patientLayout(user, section, "Laboratory Reports", loader("Loading your lab reports"));
    bindShell();
    try {
      const ordersRes = await api.get("/laboratory/orders");
      const orders = ordersRes.orders || [];
      // Fetch results for each released order
      const resultsMap = new Map();
      await Promise.allSettled(
        orders.map(async (o) => {
          try {
            const res = await api.get(`/laboratory/orders/${o._id}/results`);
            resultsMap.set(String(o._id), res.results || []);
          } catch { /* skip on error */ }
        })
      );
      document.querySelector(".admin-main").innerHTML = renderPatientLabReports(orders, resultsMap);
    } catch (err) {
      document.querySelector(".admin-main").innerHTML = errorPanel("Laboratory reports unavailable", err.message, true);
      document.querySelector("[data-retry]")?.addEventListener("click", patientRoute);
    }
    return true;
  }

  // Fallback: unknown patient section.
  app.innerHTML = patientLayout(user, section, "Not found", emptyPanel("Page not found", "This section does not exist in the patient portal."));
  bindShell();
  return true;
};

/**
 * Activation page renderer.
 * Shown when a user navigates to /patient/activate?token=...
 * The token is submitted via POST body — never via URL parameters.
 */
export const renderActivationPage = () => {
  const prefillToken = esc(new URLSearchParams(location.search).get("token") || "");
  app.innerHTML = `
    <main class="auth-page">
      <section class="auth-panel">
        <a class="admin-brand" href="/" data-link>
          <span>+</span><strong>MEDCORE<small>HOSPITAL SYSTEM</small></strong>
        </a>
        <h1>Activate your account</h1>
        <p>Set a password to complete your patient portal registration.</p>
        <form data-activate-form class="admin-form">
          <label class="admin-field">
            <span>Activation Token</span>
            <input type="text" name="token" required autocomplete="off" placeholder="Paste your activation token" value="${prefillToken}">
          </label>
          <label class="admin-field">
            <span>New Password</span>
            <input type="password" name="password" required autocomplete="new-password" minlength="8">
          </label>
          <label class="admin-field">
            <span>Confirm Password</span>
            <input type="password" name="confirmPassword" required autocomplete="new-password" minlength="8">
          </label>
          <p class="field-error" data-activate-error></p>
          <button class="admin-button primary">Activate account</button>
        </form>
        <p style="margin-top:1rem;font-size:0.875rem">Already activated? <a href="/login" data-link>Sign in</a></p>
      </section>
    </main>`;

  const form = document.querySelector("[data-activate-form]");
  const errorEl = document.querySelector("[data-activate-error]");

  form?.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (errorEl) errorEl.textContent = "";

    const data = new FormData(event.currentTarget);
    const token = data.get("token")?.trim();
    const password = data.get("password");
    const confirmPassword = data.get("confirmPassword");

    if (!token) { if (errorEl) errorEl.textContent = "Activation token is required."; return; }
    if (password !== confirmPassword) { if (errorEl) errorEl.textContent = "Passwords do not match."; return; }
    if (password.length < 8) { if (errorEl) errorEl.textContent = "Password must be at least 8 characters."; return; }

    const btn = form.querySelector("button[type=submit], button:not([type])");
    if (btn) { btn.disabled = true; btn.textContent = "Activating…"; }

    try {
      const response = await fetch(`${API_BASE_URL}/patients/activate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, password }),
      });
      const payload = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(payload.message || "Activation failed");
      }

      app.innerHTML = `
        <main class="auth-page">
          <section class="auth-panel">
            <a class="admin-brand" href="/" data-link><span>+</span><strong>MEDCORE<small>HOSPITAL SYSTEM</small></strong></a>
            <h1>Account activated</h1>
            <p>Your patient portal account is now active. You can sign in with your email and the password you just set.</p>
            <a class="admin-button primary" href="/login" data-link style="display:inline-block;margin-top:1rem">Sign in</a>
          </section>
        </main>`;

      document.querySelectorAll("[data-link]").forEach((link) => {
        link.addEventListener("click", (e) => {
          e.preventDefault();
          history.pushState({}, "", link.getAttribute("href"));
          window.dispatchEvent(new PopStateEvent("popstate"));
        });
      });
    } catch (err) {
      if (errorEl) errorEl.textContent = err.message;
      if (btn) { btn.disabled = false; btn.textContent = "Activate account"; }
    }
  });
};
