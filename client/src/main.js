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
  login,
} from "./pages/public/pages.js";
import { publicApi } from "./core/api/publicApi.js";
import { empty, unavailable } from "./components/public/States.js";
import { route as portalRoute } from "./app/portal.js";
import { patientRoute, renderActivationPage } from "./app/patientPortal.js";
import { closeSidebar } from "./components/layout/Sidebar.js";

const app = document.querySelector("#app");
let currentRenderId = 0;

const pageFor = (path) => {
  if (path === "/") return home();
  if (path === "/about") return about();
  if (path === "/hospitals") return hospitals();
  if (path === "/departments") return departments();
  if (path === "/doctors") return doctors();
  if (path === "/book-appointment") return booking();
  if (path === "/contact") return contact();
  if (path === "/login") return login();
  const hospital = path.match(/^\/hospitals\/([^/]+)$/);
  if (hospital) return detail("hospital", hospital[1]);
  const doctor = path.match(/^\/doctors\/([^/]+)$/);
  if (doctor) return detail("doctor", doctor[1]);
  return `<section class="section state" style="min-height:60vh;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;gap:1.2rem;padding:4rem 1.5rem;">
    <div style="font-size:6rem;font-weight:800;color:var(--primary,#0d7c66);line-height:1;letter-spacing:-4px;">404</div>
    <h1 style="font-size:1.6rem;font-weight:700;margin:0;">Page not found</h1>
    <p style="color:var(--muted,#6b7280);max-width:380px;margin:0;">The page you're looking for doesn't exist or has been moved. Check the URL and try again.</p>
    <a class="button button-primary" href="/" data-link style="margin-top:.5rem;">Return to home</a>
  </section>`;
};

const text = (value) => String(value || "").replace(/[&<>]/g, "");
const text2 = (value) =>
  String(value || "").replace(
    /[&<>"]/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]
  );

const setupDirectory = async (kind, renderId) => {
  const target = document.querySelector("#directory-results");
  const search = document.querySelector("#directory-search");
  if (!target || !search) return;

  const renderItems = (items, isFiltered = false) => {
    if (items.length) {
      target.innerHTML = `<div class="directory-grid">${items
        .map(
          (item) =>
            `<article class="directory-card"><h2>${text(item.name || item.userId?.name || "Profile")}</h2><p>${text(item.specialisation || item.description || item.address?.city || "Public information is available on request.")}</p></article>`
        )
        .join("")}</div>`;
    } else if (isFiltered) {
      target.innerHTML = empty("No matching results", "Try a different search.");
    } else {
      target.innerHTML = empty(
        `No ${kind} published yet`,
        `Approved ${kind} will appear here once published.`
      );
    }
  };

  try {
    const data = await publicApi[kind]();
    if (renderId !== currentRenderId) return;
    const items = data?.[kind] || data?.items || [];
    renderItems(items, false);
    search.addEventListener("input", () => {
      const query = search.value.trim().toLowerCase();
      if (!query) {
        renderItems(items, false);
        return;
      }
      renderItems(
        items.filter((item) => JSON.stringify(item).toLowerCase().includes(query)),
        true
      );
    });
  } catch (error) {
    if (renderId !== currentRenderId) return;
    target.innerHTML = unavailable(error.message || "Public information could not be loaded.");
  } finally {
    if (renderId === currentRenderId && target.querySelector(".spinner")) {
      target.innerHTML = unavailable("Public information could not be loaded.");
    }
  }
};

const setupDetail = async (kind, id, renderId) => {
  const target = document.querySelector("#detail");
  if (!target) return;
  try {
    const data = await publicApi[kind](id);
    if (renderId !== currentRenderId) return;
    const item = data?.[kind] || data;
    target.innerHTML = `<article class="detail-panel"><h2>${text(item.name || item.userId?.name || "Profile")}</h2><p>${text(item.description || item.specialisation || "Public details are provided by the participating hospital.")}</p><dl><dt>Contact</dt><dd>${text(item.phone || item.email || "Contact details are not published.")}</dd></dl><a class="button button-primary" href="/book-appointment" data-link>Book appointment</a></article>`;
  } catch (error) {
    if (renderId !== currentRenderId) return;
    target.innerHTML = unavailable(error.message || "This profile is unavailable.");
  } finally {
    if (renderId === currentRenderId && target.querySelector(".spinner")) {
      target.innerHTML = unavailable("This profile could not be loaded.");
    }
  }
};

const renderHomeStats = (hData, deptData, docData) => {
  const hEl = document.querySelector("#hp-stat-hospitals");
  const deptEl = document.querySelector("#hp-stat-departments");
  const docEl = document.querySelector("#hp-stat-doctors");
  if (hEl && hData.status === "fulfilled") {
    const count = (hData.value?.hospitals || hData.value?.items || []).length;
    hEl.textContent = count || "—";
    hEl.classList.remove("hp-stat-loading");
  }
  if (deptEl && deptData.status === "fulfilled") {
    const count = (deptData.value?.departments || deptData.value?.items || []).length;
    deptEl.textContent = count || "—";
    deptEl.classList.remove("hp-stat-loading");
  }
  if (docEl && docData.status === "fulfilled") {
    const count = (docData.value?.doctors || docData.value?.items || []).length;
    docEl.textContent = count || "—";
    docEl.classList.remove("hp-stat-loading");
  }
};

const renderHomeHospitals = (hData) => {
  const grid = document.querySelector("#hp-hospitals-grid");
  if (!grid) return;
  if (hData.status !== "fulfilled") {
    grid.innerHTML = `<div class="hp-card-loading" style="color:var(--muted)">${text2(hData.reason?.message || "Hospital information could not be loaded.")}</div>`;
    return;
  }
  const items = (hData.value?.hospitals || hData.value?.items || []).slice(0, 6);
  if (!items.length) {
    grid.innerHTML = `<div class="hp-card-loading" style="color:var(--muted)">No approved hospitals found.</div>`;
    return;
  }
  grid.innerHTML = items
    .map((h) => {
      const name = text2(h.name || "Hospital");
      const city = text2(h.address?.city || h.city || "");
      const state = text2(h.address?.state || h.state || "");
      const loc = [city, state].filter(Boolean).join(", ") || "Location not published";
      const phone = text2(h.phone || "");
      const id = h._id || h.id || "";
      return `<div class="hp-hospital-card">
        <div class="hp-hcard-icon" aria-hidden="true">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>
        </div>
        <div class="hp-hcard-body">
          <h3 class="hp-hcard-name">${name}</h3>
          <p class="hp-hcard-loc">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>
            ${loc}
          </p>
          ${phone ? `<p class="hp-hcard-phone"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07A19.5 19.5 0 0 1 4.69 12 19.79 19.79 0 0 1 1.61 3.42C1.6 2.3 2.4 1.5 3.52 1.5h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L7.91 9.91a16 16 0 0 0 6.09 6.09l1.57-1.57a2 2 0 0 1 2.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0 1 22 16.92z"/></svg>${phone}</p>` : ""}
        </div>
        <div class="hp-hcard-footer">
          ${id ? `<a class="hp-hcard-btn" href="/hospitals/${id}" data-link>View Hospital</a>` : `<a class="hp-hcard-btn" href="/hospitals" data-link>View Directory</a>`}
        </div>
      </div>`;
    })
    .join("");
};

const renderHomeDoctors = (docData) => {
  const grid = document.querySelector("#hp-doctors-grid");
  if (!grid) return;
  if (docData.status !== "fulfilled") {
    grid.innerHTML = `<div class="hp-card-loading" style="color:var(--muted)">${text2(docData.reason?.message || "Doctor information could not be loaded.")}</div>`;
    return;
  }
  const items = (docData.value?.doctors || docData.value?.items || []).slice(0, 6);
  if (!items.length) {
    grid.innerHTML = `<div class="hp-card-loading" style="color:var(--muted)">No published doctors found.</div>`;
    return;
  }
  grid.innerHTML = items
    .map((d) => {
      const name = text2(d.userId?.name || d.name || "Doctor");
      const spec = text2(d.specialisation || d.specialty || "General Practitioner");
      const id = d._id || d.id || "";
      const initials = name
        .split(" ")
        .slice(0, 2)
        .map((n) => n[0])
        .join("")
        .toUpperCase();
      return `<div class="hp-doctor-card">
        <div class="hp-dcard-avatar" aria-hidden="true">${initials}</div>
        <div class="hp-dcard-body">
          <h3 class="hp-dcard-name">${name}</h3>
          <p class="hp-dcard-spec">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg>
            ${spec}
          </p>
        </div>
        ${
          id
            ? `<a class="hp-dcard-link" href="/doctors/${id}" data-link>View Profile
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="9 18 15 12 9 6"/></svg>
        </a>`
            : ""
        }
      </div>`;
    })
    .join("");
};

const initHome = async (renderId) => {
  const [hData, deptData, docData] = await Promise.allSettled([
    publicApi.hospitals(),
    publicApi.departments(),
    publicApi.doctors(),
  ]);
  if (renderId !== currentRenderId) return;
  renderHomeStats(hData, deptData, docData);
  renderHomeHospitals(hData);
  renderHomeDoctors(docData);
};

const initializePage = (path, renderId) => {
  if (path === "/hospitals") setupDirectory("hospitals", renderId);
  if (path === "/departments") setupDirectory("departments", renderId);
  if (path === "/doctors") setupDirectory("doctors", renderId);
  if (path === "/") initHome(renderId);
  const hospital = path.match(/^\/hospitals\/([^/]+)$/);
  if (hospital) setupDetail("hospital", hospital[1], renderId);
  const doctor = path.match(/^\/doctors\/([^/]+)$/);
  if (doctor) setupDetail("doctor", doctor[1], renderId);
};

const render = () => {
  closeSidebar();
  const renderId = ++currentRenderId;
  const path = location.pathname;

  // Patient portal routes — /patient/* and activation page.
  if (path.startsWith("/patient")) {
    if (path === "/patient/activate") {
      renderActivationPage();
    } else {
      patientRoute().catch((error) => {
        console.error("[MEDCORE] Patient portal error:", error?.message || error);
        app.innerHTML =
          '<main class="auth-page"><section class="auth-panel"><h1>Portal unavailable</h1><p>Please refresh the page or try again shortly.</p></section></main>';
      });
    }
    return;
  }

  // Staff portal routes — /login and /app/*.
  if (path === "/login" || path.startsWith("/app")) {
    portalRoute().catch((error) => {
      console.error("[MEDCORE] Portal route error:", error?.message || error);
      app.innerHTML =
        '<main class="auth-page"><section class="auth-panel"><h1>Portal unavailable</h1><p>Please refresh the page or try again shortly.</p></section></main>';
    });
    return;
  }

  app.innerHTML = `${header(path)}<main>${pageFor(path)}</main>${footer()}`;
  document.querySelector(".menu-toggle")?.addEventListener("click", () => {
    const nav = document.querySelector(".site-nav");
    const toggle = document.querySelector(".menu-toggle");
    const open = nav?.classList.toggle("open");
    toggle?.setAttribute("aria-expanded", String(Boolean(open)));
  });
  initializePage(path, renderId);
};

app.addEventListener("click", (event) => {
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) {
    return;
  }
  const link = event.target.closest("[data-link]");
  if (!link) return;
  const href = link.getAttribute("href");
  if (!href?.startsWith("/")) return;
  event.preventDefault();
  document.querySelector(".site-nav")?.classList.remove("open");
  if (href === location.pathname) {
    window.scrollTo({ top: 0, behavior: "smooth" });
    return;
  }
  history.pushState({}, "", href);
  window.scrollTo(0, 0);
  render();
});

window.addEventListener("popstate", render);
render();
