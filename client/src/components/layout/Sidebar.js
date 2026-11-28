import { navigationFor, roleLabel } from "../../config/rolesConfig.js";

let sidebarControllerInitialized = false;

const getShell = () => document.querySelector(".admin-shell");

export const syncSidebarState = (isOpen) => {
  const shell = getShell();
  if (!shell) return;
  shell.classList.toggle("sidebar-open", isOpen);
  document.body.classList.toggle("sidebar-open-lock", isOpen);
  document.querySelectorAll("[data-sidebar-toggle]").forEach((btn) => {
    btn.setAttribute("aria-expanded", String(Boolean(isOpen)));
  });
};

export const closeSidebar = ({ restoreFocus = false } = {}) => {
  const shell = getShell();
  const wasOpen = shell?.classList.contains("sidebar-open");
  syncSidebarState(false);
  if (restoreFocus && wasOpen) {
    const toggle = document.querySelector("[data-sidebar-toggle]");
    if (toggle && toggle.offsetParent !== null) {
      toggle.focus();
    }
  }
};

export const toggleSidebar = () => {
  const shell = getShell();
  if (!shell) return;
  const nextOpen = !shell.classList.contains("sidebar-open");
  syncSidebarState(nextOpen);
};

export const initSidebarController = () => {
  if (sidebarControllerInitialized) return;
  sidebarControllerInitialized = true;

  document.addEventListener("click", (event) => {
    const toggle = event.target.closest("[data-sidebar-toggle]");
    if (toggle) {
      event.preventDefault();
      toggleSidebar();
      return;
    }

    if (event.target.closest("[data-sidebar-backdrop]")) {
      closeSidebar({ restoreFocus: true });
      return;
    }

    if (event.target.closest(".admin-sidebar nav a, .admin-sidebar .admin-brand")) {
      if (window.innerWidth <= 860) {
        closeSidebar();
      }
    }
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      const shell = getShell();
      if (shell?.classList.contains("sidebar-open")) {
        closeSidebar({ restoreFocus: true });
      }
    }
  });
};

export const adminSidebar = (user, current) =>
  `<aside class="admin-sidebar" id="admin-sidebar" aria-label="Portal sidebar"><a class="admin-brand" href="/app/overview" data-admin-link><span>+</span><strong>MEDCORE<small>HOSPITAL SYSTEM</small></strong></a><nav aria-label="Portal navigation"><p class="nav-label">${roleLabel(user.role)}</p>${navigationFor(user.role).map(([route, label]) => `<a href="/app/${route}" data-admin-link class="${current === route ? "active" : ""}">${label}</a>`).join("")}</nav><div class="sidebar-account"><strong>${user.name || "MEDCORE user"}</strong><span>${roleLabel(user.role)}</span><button type="button" data-sign-out>Sign out</button></div></aside>`;
