/**
 * Patient Portal Layout
 *
 * Separate from the staff DashboardLayout. Routes are under /patient/...
 */
import { navigationFor, roleLabel } from "../../config/rolesConfig.js";
import { toastRegion } from "../common/Toast.js";

const esc = (value = "") =>
  String(value ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

export const patientLayout = (user, current, title, content) => {
  const nav = navigationFor("PATIENT")
    .map(([route, label]) =>
      `<a href="/patient/${route}" data-patient-link class="${current === route ? "active" : ""}">${esc(label)}</a>`
    )
    .join("");

  const initials = (user.name || "P").slice(0, 1).toUpperCase();

  return `
<div class="admin-shell">
  <aside class="admin-sidebar" id="patient-sidebar">
    <a class="admin-brand" href="/patient/overview" data-patient-link>
      <span>+</span><strong>MEDCORE<small>PATIENT PORTAL</small></strong>
    </a>
    <nav aria-label="Patient navigation">
      <p class="nav-label">Patient</p>
      ${nav}
    </nav>
    <div class="sidebar-account">
      <strong>${esc(user.name || "Patient")}</strong>
      <span>${esc(roleLabel(user.role))}</span>
      <button data-sign-out>Sign out</button>
    </div>
  </aside>
  <div class="admin-workspace">
    <header class="admin-header">
      <button class="sidebar-toggle" data-sidebar-toggle aria-controls="patient-sidebar" aria-label="Toggle navigation">Menu</button>
      <div>
        <p class="breadcrumbs">MEDCORE / Patient Portal</p>
        <h1>${esc(title)}</h1>
      </div>
      <div class="header-profile">
        <span aria-hidden="true">${esc(initials)}</span>
        <div>
          <strong>${esc(user.name || "Patient")}</strong>
          <small>Patient</small>
        </div>
      </div>
    </header>
    <main class="admin-main">${content}</main>
  </div>
  ${toastRegion()}
</div>`;
};
