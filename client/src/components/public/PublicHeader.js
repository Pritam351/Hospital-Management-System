const nav = [["/", "Home"], ["/hospitals", "Hospitals"], ["/departments", "Departments"], ["/doctors", "Doctors"], ["/about", "About"], ["/contact", "Contact"]];
export const header = (path) => `<header class="site-header site-header-modern">
  <a class="brand brand-modern" href="/" data-link>
    <span class="brand-mark" aria-hidden="true">+</span>
    <span>MEDCORE<small>HEALTH PLATFORM</small></span>
  </a>
  <button class="menu-toggle" type="button" aria-label="Toggle navigation" aria-expanded="false">
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="18" x2="21" y2="18"/></svg>
  </button>
  <nav class="site-nav" aria-label="Primary navigation">
    ${nav.map(([href, label]) => `<a href="${href}" data-link class="${path === href ? "active" : ""}">${label}</a>`).join("")}
    <a class="button button-primary hp-nav-cta" href="/login" data-link>Staff Sign In</a>
  </nav>
</header>`;
