import "./styles/input.css";
import { header } from "./components/public/PublicHeader.js";
import { footer } from "./components/public/PublicFooter.js";
import { home, about, hospitals, departments, doctors, detail, booking, contact, login } from "./pages/public/pages.js";

const app = document.querySelector("#app");
const pageFor = (path) => {
  if (path === "/") return home(); if (path === "/about") return about(); if (path === "/hospitals") return hospitals(); if (path === "/departments") return departments(); if (path === "/doctors") return doctors(); if (path === "/book-appointment") return booking(); if (path === "/contact") return contact(); if (path === "/login") return login();
  const hospital = path.match(/^\/hospitals\/([^/]+)$/); if (hospital) return detail("hospital", hospital[1]); const doctor = path.match(/^\/doctors\/([^/]+)$/); if (doctor) return detail("doctor", doctor[1]);
  return `<section class="section state"><h1>Page not found</h1><p>The page you requested is unavailable.</p><a class="button button-primary" href="/" data-link>Return home</a></section>`;
};
const render = () => { const path = location.pathname; app.innerHTML = `${header(path)}<main>${pageFor(path)}</main>${footer()}`; document.querySelectorAll("[data-link]").forEach((link) => link.addEventListener("click", (event) => { const href = link.getAttribute("href"); if (!href?.startsWith("/")) return; event.preventDefault(); history.pushState({}, "", href); render(); })); document.querySelector(".menu-toggle")?.addEventListener("click", () => document.querySelector(".site-nav").classList.toggle("open")); };
window.addEventListener("popstate", render); render();
