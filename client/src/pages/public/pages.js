import { loading } from "../../components/public/States.js";

const section = (eyebrow, title, body) => `<section class="section"><div class="section-heading"><span class="eyebrow">${eyebrow}</span><h1>${title}</h1></div>${body}</section>`;
const directory = (title, description) => section("Discover care", title, `<p class="lead">${description}</p><div class="directory-tools"><label class="search-field"><span>Search</span><input id="directory-search" type="search" placeholder="Search ${title.toLowerCase()}" /></label></div><div id="directory-results">${loading()}</div>`);

export const home = () => `
<div class="hp-hero">
  <div class="hp-hero-inner">
    <div class="hp-hero-content">
      <span class="hp-eyebrow">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M22 12h-4l-3 9L9 3l-3 9H2"/></svg>
        Multi-Hospital Healthcare Platform
      </span>
      <h1 class="hp-hero-title">Advanced Healthcare<br><span class="hp-gradient-text">Management System</span></h1>
      <p class="hp-hero-desc">MEDCORE connects patients to verified hospitals, specialist doctors, and clinical departments — bringing clarity, trust, and efficiency to modern healthcare access.</p>
      <div class="hp-hero-actions">
        <a class="hp-btn-primary" href="/hospitals" data-link>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M9 9h6M9 12h6M9 15h4"/></svg>
          Explore Hospitals
        </a>
        <a class="hp-btn-secondary" href="/doctors" data-link>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 7h-9"/><path d="M14 17H5"/><circle cx="17" cy="17" r="3"/><circle cx="7" cy="7" r="3"/></svg>
          Find a Doctor
        </a>
      </div>
      <div class="hp-hero-badges">
        <span class="hp-badge"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"/></svg>Verified Hospitals</span>
        <span class="hp-badge"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"/></svg>Published Doctors</span>
        <span class="hp-badge"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"/></svg>Secure Platform</span>
      </div>
    </div>
    <div class="hp-hero-visual">
      <div class="hp-hero-card hp-card-main">
        <div class="hp-hero-card-icon">
          <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>
        </div>
        <div>
          <div class="hp-hero-card-label">Hospital Network</div>
          <div class="hp-hero-card-title">Verified Care Centres</div>
          <div class="hp-hero-card-sub">Approved, monitored &amp; trusted</div>
        </div>
      </div>
      <div class="hp-hero-card hp-card-secondary">
        <div class="hp-hero-card-icon hp-card-icon-teal">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
        </div>
        <div>
          <div class="hp-hero-card-label">Specialists</div>
          <div class="hp-hero-card-title">Qualified Doctors</div>
          <div class="hp-hero-card-sub">Across all departments</div>
        </div>
      </div>
      <div class="hp-hero-card hp-card-tertiary">
        <div class="hp-hero-card-icon hp-card-icon-green">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
        </div>
        <div>
          <div class="hp-hero-card-label">Appointments</div>
          <div class="hp-hero-card-title">Managed Scheduling</div>
          <div class="hp-hero-card-sub">Real-time availability</div>
        </div>
      </div>
      <div class="hp-hero-decoration">
        <div class="hp-deco-ring hp-deco-ring-1"></div>
        <div class="hp-deco-ring hp-deco-ring-2"></div>
        <div class="hp-deco-pulse"></div>
      </div>
    </div>
  </div>
</div>

<div class="hp-stats-bar">
  <div class="hp-stats-inner" id="hp-stats">
    <div class="hp-stat-item">
      <div class="hp-stat-num hp-stat-loading" id="hp-stat-hospitals">—</div>
      <div class="hp-stat-label">Approved Hospitals</div>
    </div>
    <div class="hp-stat-divider"></div>
    <div class="hp-stat-item">
      <div class="hp-stat-num hp-stat-loading" id="hp-stat-departments">—</div>
      <div class="hp-stat-label">Clinical Departments</div>
    </div>
    <div class="hp-stat-divider"></div>
    <div class="hp-stat-item">
      <div class="hp-stat-num hp-stat-loading" id="hp-stat-doctors">—</div>
      <div class="hp-stat-label">Published Doctors</div>
    </div>
    <div class="hp-stat-divider"></div>
    <div class="hp-stat-item">
      <div class="hp-stat-num">7</div>
      <div class="hp-stat-label">Platform Services</div>
    </div>
  </div>
</div>

<div class="hp-section">
  <div class="hp-section-inner">
    <div class="hp-section-head">
      <span class="hp-section-eyebrow">How It Works</span>
      <h2 class="hp-section-title">Your path to quality care</h2>
      <p class="hp-section-sub">MEDCORE simplifies healthcare access through a clear, four-step discovery process.</p>
    </div>
    <div class="hp-steps">
      <div class="hp-step">
        <div class="hp-step-num">01</div>
        <div class="hp-step-icon">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>
        </div>
        <h3>Explore Hospitals</h3>
        <p>Browse our directory of verified, approved hospitals with public profiles and contact details.</p>
      </div>
      <div class="hp-step-connector" aria-hidden="true"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="9 18 15 12 9 6"/></svg></div>
      <div class="hp-step">
        <div class="hp-step-num">02</div>
        <div class="hp-step-icon">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="16"/><line x1="8" y1="12" x2="16" y2="12"/></svg>
        </div>
        <h3>Find a Department</h3>
        <p>Explore clinical departments across hospitals to find the speciality that fits your needs.</p>
      </div>
      <div class="hp-step-connector" aria-hidden="true"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="9 18 15 12 9 6"/></svg></div>
      <div class="hp-step">
        <div class="hp-step-num">03</div>
        <div class="hp-step-icon">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
        </div>
        <h3>Choose a Doctor</h3>
        <p>Review published doctor profiles and their specialisations to find your ideal specialist.</p>
      </div>
      <div class="hp-step-connector" aria-hidden="true"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="9 18 15 12 9 6"/></svg></div>
      <div class="hp-step">
        <div class="hp-step-num">04</div>
        <div class="hp-step-icon">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
        </div>
        <h3>Access Appointments</h3>
        <p>View available appointment options when a hospital has enabled public scheduling.</p>
      </div>
    </div>
  </div>
</div>

<div class="hp-section hp-section-alt">
  <div class="hp-section-inner">
    <div class="hp-section-head">
      <span class="hp-section-eyebrow">Featured Hospitals</span>
      <h2 class="hp-section-title">Approved care centres</h2>
      <p class="hp-section-sub">Explore publicly approved hospitals on the MEDCORE platform.</p>
    </div>
    <div id="hp-hospitals-grid" class="hp-hospitals-grid">
      <div class="hp-card-loading"><span class="spinner"></span>Loading hospitals…</div>
    </div>
    <div class="hp-section-cta">
      <a class="hp-btn-outline" href="/hospitals" data-link>View all hospitals
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="9 18 15 12 9 6"/></svg>
      </a>
    </div>
  </div>
</div>

<div class="hp-section">
  <div class="hp-section-inner">
    <div class="hp-section-head">
      <span class="hp-section-eyebrow">Our Specialists</span>
      <h2 class="hp-section-title">Find a specialist doctor</h2>
      <p class="hp-section-sub">Browse published doctors across MEDCORE hospitals and specialties.</p>
    </div>
    <div id="hp-doctors-grid" class="hp-doctors-grid">
      <div class="hp-card-loading"><span class="spinner"></span>Loading doctors…</div>
    </div>
    <div class="hp-section-cta">
      <a class="hp-btn-outline" href="/doctors" data-link>Browse all doctors
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="9 18 15 12 9 6"/></svg>
      </a>
    </div>
  </div>
</div>

<div class="hp-section hp-section-alt">
  <div class="hp-section-inner">
    <div class="hp-section-head">
      <span class="hp-section-eyebrow">Platform Capabilities</span>
      <h2 class="hp-section-title">Comprehensive healthcare management</h2>
      <p class="hp-section-sub">MEDCORE delivers an integrated suite of tools for modern healthcare operations.</p>
    </div>
    <div class="hp-features-grid">
      <div class="hp-feature-card">
        <div class="hp-feature-icon hp-fi-navy">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>
        </div>
        <h3>Hospital Management</h3>
        <p>End-to-end hospital administration with multi-branch support, staff management, and operational dashboards.</p>
      </div>
      <div class="hp-feature-card">
        <div class="hp-feature-icon hp-fi-teal">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/><polyline points="10 9 9 9 8 9"/></svg>
        </div>
        <h3>Electronic Medical Records</h3>
        <p>Secure, structured patient records with encounter history, diagnoses, and clinical documentation.</p>
      </div>
      <div class="hp-feature-card">
        <div class="hp-feature-icon hp-fi-blue">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
        </div>
        <h3>Appointment Management</h3>
        <p>Smart scheduling with doctor availability, queue management, and appointment tracking workflows.</p>
      </div>
      <div class="hp-feature-card">
        <div class="hp-feature-icon hp-fi-purple">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M9 3H5a2 2 0 0 0-2 2v4m6-6h10a2 2 0 0 1 2 2v4M9 3v18m0 0h10a2 2 0 0 0 2-2V9M9 21H5a2 2 0 0 1-2-2V9m0 0h18"/></svg>
        </div>
        <h3>Laboratory Management</h3>
        <p>Test order management, result tracking, and seamless integration with patient records and encounters.</p>
      </div>
      <div class="hp-feature-card">
        <div class="hp-feature-icon hp-fi-green">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M10.5 2h3l1 7H9.5l1-7z"/><path d="M5 9h14l1 13H4L5 9z"/><line x1="12" y1="9" x2="12" y2="22"/></svg>
        </div>
        <h3>Pharmacy Management</h3>
        <p>Prescription dispensing, stock control, and drug inventory management integrated with clinical workflows.</p>
      </div>
      <div class="hp-feature-card">
        <div class="hp-feature-icon hp-fi-amber">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="1" x2="12" y2="23"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg>
        </div>
        <h3>Billing &amp; Payments</h3>
        <p>Comprehensive billing management, invoice generation, and payment tracking for all hospital services.</p>
      </div>
      <div class="hp-feature-card">
        <div class="hp-feature-icon hp-fi-cyan">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
        </div>
        <h3>Patient Portal</h3>
        <p>Secure patient access to records, appointments, lab results, prescriptions, and billing information.</p>
      </div>
    </div>
  </div>
</div>

<div class="hp-cta-section">
  <div class="hp-cta-inner">
    <div class="hp-cta-deco" aria-hidden="true">
      <div class="hp-cta-ring hp-cta-ring-1"></div>
      <div class="hp-cta-ring hp-cta-ring-2"></div>
    </div>
    <div class="hp-cta-content">
      <span class="hp-section-eyebrow hp-cta-eyebrow">Get Started Today</span>
      <h2 class="hp-cta-title">Ready to explore MEDCORE?</h2>
      <p class="hp-cta-desc">Discover verified hospitals and specialist doctors, then access healthcare services through MEDCORE's unified platform.</p>
      <div class="hp-cta-actions">
        <a class="hp-btn-primary" href="/hospitals" data-link>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M9 9h6M9 12h6M9 15h4"/></svg>
          Explore Hospitals
        </a>
        <a class="hp-btn-light" href="/doctors" data-link>
          Find a Specialist
        </a>
      </div>
    </div>
  </div>
</div>
`;

export const about = () => section("About MEDCORE", "Care operations, connected", `<div class="prose"><p>MEDCORE is a multi-hospital healthcare management platform designed to make clinical operations clearer for hospitals and care access simpler for patients.</p><p>Public information is published only when a hospital approves it. Private medical records and hospital administration are not available through this website.</p></div>`);
export const hospitals = () => directory("Hospital directory", "Search publicly available information for approved MEDCORE hospitals.");
export const departments = () => directory("Departments", "Explore published clinical departments across participating hospitals.");
export const doctors = () => directory("Doctor directory", "Search published doctor information by name or specialisation.");
export const detail = (kind) => section(kind === "hospital" ? "Hospital" : "Doctor", `${kind === "hospital" ? "Hospital" : "Doctor"} profile`, `<div id="detail">${loading()}</div>`);
export const booking = () => section("Appointment request", "Book through an approved hospital", `<p class="lead">Online public booking requires the hospital to expose a dedicated, privacy-safe booking endpoint. The current API only permits authenticated staff or patient requests.</p><form class="booking-form" id="booking-form"><div class="form-grid"><label>Hospital<select required disabled><option>Public hospital selection is not yet available</option></select></label><label>Department<select required disabled><option>Public department selection is not yet available</option></select></label><label>Doctor<select required disabled><option>Public doctor selection is not yet available</option></select></label><label>Preferred date<input type="date" required></label><label>Full name<input required autocomplete="name"></label><label>Phone number<input required inputmode="tel" autocomplete="tel"></label></div><label>Reason for visit<textarea rows="4"></textarea></label><p class="form-note">MEDCORE will show actual availability and confirmation only after the hospital enables public booking.</p><button class="button button-primary" disabled>Public booking unavailable</button></form>`);
export const contact = () => section("Contact", "Contact MEDCORE", `<p class="lead">Use this form to prepare a message to the MEDCORE team. A public contact-submission API has not yet been configured.</p><form class="contact-form" id="contact-form"><div class="form-grid"><label>Name<input required autocomplete="name"></label><label>Email<input type="email" required autocomplete="email"></label></div><label>Message<textarea rows="5" required></textarea></label><button class="button button-primary" type="submit">Send message</button><p class="form-note" id="contact-message" role="status"></p></form><script>document.querySelector('#contact-form').addEventListener('submit',(event)=>{event.preventDefault();document.querySelector('#contact-message').textContent='Message submission is not configured yet. Please use your approved MEDCORE support channel.';});</script>`);
export const login = () => section("Sign in", "Access your MEDCORE account", `<div class="login-choice"><h2>Staff and patient portal</h2><p>Use your hospital-issued MEDCORE account. The role-specific portal is outside this public website phase.</p><form id="login-form" class="contact-form"><label>Email<input type="email" name="email" required autocomplete="email"></label><label>Password<input type="password" name="password" required autocomplete="current-password"></label><button class="button button-primary">Sign in</button><p id="login-message" class="form-note" role="status"></p></form></div><script type="module">import { publicApi } from '/src/core/api/publicApi.js';document.querySelector('#login-form').addEventListener('submit',async(event)=>{event.preventDefault();const form=new FormData(event.currentTarget);const message=document.querySelector('#login-message');message.textContent='Signing in…';try{const data=await publicApi.login(form.get('email'),form.get('password'));sessionStorage.setItem('medcoreAccessToken',data.accessToken);message.textContent='Signed in successfully. Your role-specific portal is being prepared.';}catch(error){message.textContent=error.message;}});</script>`);
