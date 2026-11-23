import "./styles/input.css";
import { header } from "./components/public/PublicHeader.js";
import { footer } from "./components/public/PublicFooter.js";
import {
  home,
  about,
  hospitals,
  departments,
  doctors,
  detail,
  booking,
  contact,
  login } from "./pages/public/pages.js";
import { publicApi } from "./core/api/publicApi.js";
import { empty, unavailable } from "./components/public/States.js";
import { route as portalRoute } from "./app/portal.js";
import { patientRoute, renderActivationPage } from "./app/patientPortal.js";

const app = document.querySelector("#app");
const pageFor = (path) => {
  if (path === "/") return home(); if (path === "/about") return about(); if (path === "/hospitals") return hospitals(); if (path === "/departments") return departments(); if (path === "/doctors") return doctors(); if (path === "/book-appointment") return booking(); if (path === "/contact") return contact(); if (path === "/login") return login();
  const hospital = path.match(/^\/hospitals\/([^/]+)$/); if (hospital) return detail("hospital", hospital[1]); const doctor = path.match(/^\/doctors\/([^/]+)$/); if (doctor) return detail("doctor", doctor[1]);
  return `<section class="section state"><h1>Page not found</h1><p>The page you requested is unavailable.</p><a class="button button-primary" href="/" data-link>Return home</a></section>`;
};
const text = (value) => String(value || "").replace(/[&<>]/g, "");
const setupDirectory = async (kind) => {
  const target = document.querySelector("#directory-results");
  const search = document.querySelector("#directory-search");
  if (!target || !search) return;
  const renderItems = (items) => {
    target.innerHTML = items.length ? `<div class="directory-grid">${items.map((item) => `<article class="directory-card"><h2>${text(item.name || item.userId?.name || "Profile")}</h2><p>${text(item.specialisation || item.description || item.address?.city || "Public information is available on request.")}</p></article>`).join("")}</div>` : empty("No matching results", "Try a different search.");
  };
  try {
    const data = await publicApi[kind]();
    const items = data[kind] || data.items || [];
    renderItems(items);
    search.addEventListener("input", () => renderItems(items.filter((item) => JSON.stringify(item).toLowerCase().includes(search.value.toLowerCase()))));
  } catch (error) { target.innerHTML = unavailable(error.message || "Public information could not be loaded."); }
  finally { if (target.querySelector(".spinner")) target.innerHTML = unavailable("Public information could not be loaded."); }
};
const setupDetail = async (kind, id) => {
  const target = document.querySelector("#detail"); if (!target) return;
  try { const data = await publicApi[kind](id); const item = data[kind] || data; target.innerHTML = `<article class="detail-panel"><h2>${text(item.name || item.userId?.name || "Profile")}</h2><p>${text(item.description || item.specialisation || "Public details are provided by the participating hospital.")}</p><dl><dt>Contact</dt><dd>${text(item.phone || item.email || "Contact details are not published.")}</dd></dl><a class="button button-primary" href="/book-appointment" data-link>Book appointment</a></article>`; } catch (error) { target.innerHTML = unavailable(error.message || "This profile is unavailable."); }
  finally { if (target.querySelector(".spinner")) target.innerHTML = unavailable("This profile could not be loaded."); }
};
const initializePage = (path) => {
  if (path === "/hospitals") setupDirectory("hospitals");
  if (path === "/departments") setupDirectory("departments");
  if (path === "/doctors") setupDirectory("doctors");
  const hospital = path.match(/^\/hospitals\/([^/]+)$/); if (hospital) setupDetail("hospital", hospital[1]);
  const doctor = path.match(/^\/doctors\/([^/]+)$/); if (doctor) setupDetail("doctor", doctor[1]);
};
const render = () => {
  const path = location.pathname;

  // Patient portal routes — /patient/* and activation page.
  if (path.startsWith("/patient")) {
    if (path === "/patient/activate") {
      renderActivationPage();
    } else {
      patientRoute().catch((error) => {
        console.error("[MEDCORE] Patient portal error:", error?.message || error);
        app.innerHTML = '<main class="auth-page"><section class="auth-panel"><h1>Portal unavailable</h1><p>Please refresh the page or try again shortly.</p></section></main>';
      });
    }
    return;
  }

  // Staff portal routes — /login and /app/*.
  if (path === "/login" || path.startsWith("/app")) {
    portalRoute().catch((error) => {
      console.error("[MEDCORE] Portal route error:", error?.message || error);
      app.innerHTML = '<main class="auth-page"><section class="auth-panel"><h1>Portal unavailable</h1><p>Please refresh the page or try again shortly.</p></section></main>';
    });
    return;
  }
  app.innerHTML = `${header(path)}<main>${pageFor(path)}</main>${footer()}`;
  document.querySelectorAll("[data-link]").forEach((link) => link.addEventListener("click", (event) => { const href = link.getAttribute("href"); if (!href?.startsWith("/")) return; event.preventDefault(); history.pushState({}, "", href); render(); }));
  document.querySelector(".menu-toggle")?.addEventListener("click", () => document.querySelector(".site-nav").classList.toggle("open"));
  initializePage(path);
};
window.addEventListener("popstate", render); render();
