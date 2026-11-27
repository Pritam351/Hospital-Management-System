export const footer = () => `<footer class="site-footer-new">
  <div class="site-footer-top">
    <div class="sf-brand-col">
      <a class="brand sf-brand" href="/" data-link>
        <span class="brand-mark" aria-hidden="true">+</span>
        <span>MEDCORE<small>HEALTH PLATFORM</small></span>
      </a>
      <p class="sf-tagline">Connecting patients to verified hospitals, specialist doctors, and healthcare services through a modern, unified platform.</p>
      <div class="sf-socials" aria-label="Platform links">
        <a href="/about" data-link class="sf-social-btn" title="About MEDCORE">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
        </a>
        <a href="/contact" data-link class="sf-social-btn" title="Contact us">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/><polyline points="22,6 12,13 2,6"/></svg>
        </a>
      </div>
    </div>
    <div class="sf-links-col">
      <h4 class="sf-col-title">Hospital Directory</h4>
      <a href="/hospitals" data-link>Browse hospitals</a>
      <a href="/departments" data-link>Departments</a>
      <a href="/doctors" data-link>Find a doctor</a>
    </div>
    <div class="sf-links-col">
      <h4 class="sf-col-title">Platform</h4>
      <a href="/about" data-link>About MEDCORE</a>
      <a href="/contact" data-link>Contact us</a>
      <a href="/login" data-link>Staff sign in</a>
    </div>
    <div class="sf-links-col">
      <h4 class="sf-col-title">Healthcare Services</h4>
      <span class="sf-service">Hospital Management</span>
      <span class="sf-service">Electronic Medical Records</span>
      <span class="sf-service">Appointment Management</span>
      <span class="sf-service">Laboratory &amp; Pharmacy</span>
    </div>
  </div>
  <div class="site-footer-bottom">
    <p class="sf-copy">&copy; ${new Date().getFullYear()} MEDCORE HMS. All rights reserved. Platform information is subject to hospital approval.</p>
    <div class="sf-bottom-links">
      <a href="/about" data-link>About</a>
      <a href="/contact" data-link>Contact</a>
      <a href="/login" data-link>Staff Sign In</a>
    </div>
  </div>
</footer>`;
