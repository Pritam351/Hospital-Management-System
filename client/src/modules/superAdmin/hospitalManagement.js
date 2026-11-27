import { api } from "../../core/api/apiClient.js";
import { statusBadge } from "../../components/common/Table.js";
import { showToast } from "../../components/common/Toast.js";
import { esc, formatCurrency, formatNumber, renderHorizontalBarChart } from "./charts.js";
import { openCreateHospitalAdminModal } from "./createAdminModal.js";

const generateTempPassword = () => {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%";
  let pwd = "";
  const arr = new Uint32Array(14);
  crypto.getRandomValues(arr);
  for (let i = 0; i < arr.length; i += 1) {
    pwd += chars[arr[i] % chars.length];
  }
  return pwd;
};

const formatDate = (val) => {
  if (!val) return "—";
  const d = new Date(val);
  return Number.isNaN(d.getTime())
    ? "—"
    : d.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
};

const formatDateTime = (val) => {
  if (!val) return "—";
  const d = new Date(val);
  return Number.isNaN(d.getTime())
    ? "—"
    : d.toLocaleString("en-IN", {
        day: "2-digit",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
      });
};

export const renderHospitalsList = (data, filters = {}) => {
  const hospitals = data.hospitals || [];
  const pagination = data.pagination || { page: 1, pages: 1, total: hospitals.length };

  return `
    <section class="page-heading">
      <div>
        <h2>Hospitals Management</h2>
        <p>Onboard, verify, monitor, and administer hospital tenants across the platform.</p>
      </div>
    </section>

    <details class="create-panel">
      <summary>+ Onboard New Hospital</summary>
      <form data-create-hospital class="admin-form">
        <label class="admin-field">
          <span>Hospital Name <b>*</b></span>
          <input type="text" name="name" required maxlength="150" placeholder="e.g. Apollo Care Center" />
        </label>
        <label class="admin-field">
          <span>Hospital Code <b>*</b></span>
          <input type="text" name="code" required maxlength="20" placeholder="e.g. APL-BLR" />
        </label>
        <label class="admin-field">
          <span>Official Email <b>*</b></span>
          <input type="email" name="email" required placeholder="admin@hospital.org" />
        </label>
        <label class="admin-field">
          <span>Phone Number <b>*</b></span>
          <input type="text" name="phone" required maxlength="20" placeholder="+91 98765 43210" />
        </label>
        <label class="admin-field">
          <span>City</span>
          <input type="text" name="city" placeholder="Bengaluru" />
        </label>
        <label class="admin-field">
          <span>State</span>
          <input type="text" name="state" placeholder="Karnataka" />
        </label>
        <div class="form-actions">
          <button type="submit" class="admin-button primary">Create Hospital</button>
        </div>
      </form>
    </details>

    <section class="data-panel">
      <form class="sa-toolbar" data-hospitals-filter>
        <input type="search" name="search" value="${esc(filters.search || "")}" placeholder="Search hospital name, code, email, city..." class="sa-search-input" />
        <select name="status" aria-label="Filter by verification status">
          <option value="">All Statuses</option>
          <option value="VERIFIED" ${filters.status === "VERIFIED" ? "selected" : ""}>Verified</option>
          <option value="PENDING" ${filters.status === "PENDING" ? "selected" : ""}>Pending</option>
          <option value="SUSPENDED" ${filters.status === "SUSPENDED" ? "selected" : ""}>Suspended</option>
          <option value="REJECTED" ${filters.status === "REJECTED" ? "selected" : ""}>Rejected</option>
        </select>
        <select name="isActive" aria-label="Filter by active state">
          <option value="">All Active States</option>
          <option value="true" ${filters.isActive === "true" ? "selected" : ""}>Active Only</option>
          <option value="false" ${filters.isActive === "false" ? "selected" : ""}>Inactive Only</option>
        </select>
        <button type="submit" class="admin-button secondary">Filter</button>
      </form>

      ${
        hospitals.length
          ? `<div class="table-scroll">
              <table class="data-table">
                <thead>
                  <tr>
                    <th>Hospital & Code</th>
                    <th>Status</th>
                    <th>Administrator</th>
                    <th>Doctors</th>
                    <th>Staff</th>
                    <th>Patients</th>
                    <th>Appointments</th>
                    <th>Revenue Summary</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  ${hospitals
                    .map((h) => {
                      const primaryAdmin = h.admins?.[0];
                      const adminHtml = primaryAdmin
                        ? `<strong>${esc(primaryAdmin.name)}</strong><br><small style="color:var(--muted);">${esc(primaryAdmin.email)}</small>${h.admins.length > 1 ? ` <small class="status-badge neutral">+${h.admins.length - 1}</small>` : ""}`
                        : `<span class="status-badge warning">No Admin</span>`;

                      const statusAction =
                        h.status === "PENDING"
                          ? `<button type="button" class="admin-button primary sa-btn-sm" data-hosp-status="${esc(h._id)}" data-target-status="VERIFIED">Verify</button>`
                          : h.status === "VERIFIED"
                            ? `<button type="button" class="admin-button secondary sa-btn-sm" data-hosp-status="${esc(h._id)}" data-target-status="SUSPENDED">Suspend</button>`
                            : h.status === "SUSPENDED"
                              ? `<button type="button" class="admin-button primary sa-btn-sm" data-hosp-status="${esc(h._id)}" data-target-status="VERIFIED">Reactivate</button>`
                              : "";

                      return `
                        <tr>
                          <td>
                            <a href="/app/hospitals/${esc(h._id)}" data-admin-link><strong>${esc(h.name)}</strong></a>
                            <br><small style="color:var(--muted);">${esc(h.code)}${h.address?.city ? ` • ${esc(h.address.city)}` : ""}</small>
                          </td>
                          <td>${statusBadge(h.status)} ${statusBadge(h.isActive ? "ACTIVE" : "INACTIVE")}</td>
                          <td>${adminHtml}</td>
                          <td>${formatNumber(h.doctorCount)}</td>
                          <td>${formatNumber(h.staffCount)}</td>
                          <td>${formatNumber(h.patientCount)}</td>
                          <td>${formatNumber(h.appointmentCount)}</td>
                          <td>
                            <strong style="color:var(--success);">${formatCurrency(h.collectedRevenue)}</strong>
                            <br><small style="color:var(--warning);">Due: ${formatCurrency(h.outstandingBalance)}</small>
                          </td>
                          <td>
                            <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;">
                              <a href="/app/hospitals/${esc(h._id)}" data-admin-link class="admin-button secondary sa-btn-sm" style="display:inline-flex;align-items:center;text-decoration:none;">Details</a>
                              <button type="button" class="admin-button primary sa-btn-sm" data-open-create-admin="${esc(h._id)}" data-hosp-name="${esc(h.name)}" data-hosp-code="${esc(h.code)}">Create Hospital Admin</button>
                              ${statusAction}
                            </div>
                          </td>
                        </tr>
                      `;
                    })
                    .join("")}
                </tbody>
              </table>
            </div>`
          : `<section class="admin-state"><h2>No hospitals found</h2><p>Adjust your search or filters, or onboard a new hospital above.</p></section>`
      }

      <div class="sa-pagination">
        <span>Showing page ${pagination.page} of ${pagination.pages || 1} (${formatNumber(pagination.total)} total)</span>
        <div style="display:flex;gap:8px;">
          <button type="button" class="admin-button secondary sa-btn-sm" data-hosp-page="${pagination.page - 1}" ${pagination.page <= 1 ? "disabled" : ""}>Previous</button>
          <button type="button" class="admin-button secondary sa-btn-sm" data-hosp-page="${pagination.page + 1}" ${pagination.page >= (pagination.pages || 1) ? "disabled" : ""}>Next</button>
        </div>
      </div>
    </section>
  `;
};

export const bindHospitalsList = (filters, onReload) => {
  document.querySelector("[data-create-hospital]")?.addEventListener("submit", async (event) => {
    event.preventDefault();
    const fd = new FormData(event.currentTarget);
    const payload = {
      name: fd.get("name"),
      code: fd.get("code"),
      email: fd.get("email"),
      phone: fd.get("phone"),
      address: {
        city: fd.get("city") || "",
        state: fd.get("state") || "",
      },
    };
    try {
      await api.post("/hospitals", payload);
      showToast("Hospital onboarded successfully.");
      onReload({ ...filters, page: 1 });
    } catch (err) {
      showToast(err.message, "error");
    }
  });

  document.querySelector("[data-hospitals-filter]")?.addEventListener("submit", (event) => {
    event.preventDefault();
    const fd = new FormData(event.currentTarget);
    onReload({
      search: fd.get("search") || "",
      status: fd.get("status") || "",
      isActive: fd.get("isActive") || "",
      page: 1,
    });
  });

  document.querySelectorAll("[data-hosp-status]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const id = btn.getAttribute("data-hosp-status");
      const status = btn.getAttribute("data-target-status");
      try {
        await api.patch(`/hospitals/${id}/status`, { status });
        showToast(`Hospital status updated to ${status}.`);
        onReload(filters);
      } catch (err) {
        showToast(err.message, "error");
      }
    });
  });

  document.querySelectorAll("[data-hosp-page]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const page = Number(btn.getAttribute("data-hosp-page"));
      if (page >= 1) onReload({ ...filters, page });
    });
  });

  document.querySelectorAll("[data-open-create-admin]").forEach((btn) => {
    btn.addEventListener("click", () => {
      openCreateHospitalAdminModal({
        hospitalId: btn.getAttribute("data-open-create-admin"),
        hospitalName: btn.getAttribute("data-hosp-name"),
        hospitalCode: btn.getAttribute("data-hosp-code"),
        onSuccess: () => onReload(filters),
      });
    });
  });
};

const renderStaffTable = (rows = [], roleTitle = "Staff") => {
  if (!rows.length) {
    return `<section class="admin-state"><h2>No ${esc(roleTitle.toLowerCase())}</h2><p>No accounts with this role are registered in this hospital.</p></section>`;
  }
  return `
    <div class="table-scroll">
      <table class="data-table">
        <thead>
          <tr>
            <th>Name</th>
            <th>Email</th>
            <th>Phone</th>
            <th>Employee ID</th>
            <th>Designation</th>
            <th>Department</th>
            <th>Status</th>
          </tr>
        </thead>
        <tbody>
          ${rows
            .map(
              (r) => `
            <tr>
              <td><strong>${esc(r.name)}</strong></td>
              <td>${esc(r.email)}</td>
              <td>${esc(r.phone || "—")}</td>
              <td>${esc(r.employeeId || "—")}</td>
              <td>${esc(r.designation || "—")}</td>
              <td>${esc(r.department?.name || "—")}</td>
              <td>${statusBadge(r.isActive ? "ACTIVE" : "INACTIVE")}</td>
            </tr>`
            )
            .join("")}
        </tbody>
      </table>
    </div>
  `;
};

export const renderHospitalDetails = (overview, activeTab = "overview") => {
  const h = overview.hospital || {};
  const admins = overview.admins || [];
  const doctors = overview.doctors || [];
  const staff = overview.staffByRole || {};
  const patients = overview.patients || [];
  const appointments = overview.appointments || [];
  const fin = overview.financialSummary || {};

  const tabs = [
    ["overview", "Overview"],
    ["administrator", `Administrator (${admins.length})`],
    ["doctors", `Doctors (${doctors.length})`],
    ["nurses", `Nurses (${(staff.NURSE || []).length})`],
    ["receptionists", `Receptionists (${(staff.RECEPTIONIST || []).length})`],
    ["lab_technicians", `Lab Technicians (${(staff.LAB_TECHNICIAN || []).length})`],
    ["pharmacists", `Pharmacists (${(staff.PHARMACIST || []).length})`],
    ["accountants", `Accountants (${(staff.ACCOUNTANT || []).length})`],
    ["patients", `Patients (${formatNumber(overview.patientTotal)})`],
    ["appointments", `Appointments (${formatNumber(overview.appointmentTotal)})`],
    ["financial", "Financial Summary"],
  ];

  let tabContent = "";

  if (activeTab === "overview") {
    const addr = h.address || {};
    const addressLine = [addr.street, addr.city, addr.state, addr.postalCode, addr.country]
      .filter(Boolean)
      .join(", ");
    tabContent = `
      <div class="sa-detail-grid">
        <article class="data-panel">
          <h3>Hospital Information</h3>
          <dl class="sa-dl">
            <dt>Hospital Name</dt><dd>${esc(h.name)}</dd>
            <dt>Hospital Code</dt><dd><code>${esc(h.code)}</code></dd>
            <dt>Verification Status</dt><dd>${statusBadge(h.status)}</dd>
            <dt>Active Status</dt><dd>${statusBadge(h.isActive ? "ACTIVE" : "INACTIVE")}</dd>
            <dt>Email</dt><dd>${esc(h.email)}</dd>
            <dt>Phone</dt><dd>${esc(h.phone)}</dd>
            <dt>Address</dt><dd>${esc(addressLine || "Not provided")}</dd>
            <dt>Onboarded On</dt><dd>${formatDate(h.createdAt)}</dd>
            <dt>Verified On</dt><dd>${formatDate(h.verifiedAt)}</dd>
          </dl>
        </article>
        <article class="data-panel">
          <h3>Operational Snapshot</h3>
          <div class="metric-grid" style="margin-bottom:0;">
            <div class="metric"><span>Administrators</span><strong>${admins.length}</strong></div>
            <div class="metric"><span>Doctors</span><strong>${doctors.length}</strong></div>
            <div class="metric"><span>Nurses & Staff</span><strong>${
              (staff.NURSE || []).length +
              (staff.RECEPTIONIST || []).length +
              (staff.LAB_TECHNICIAN || []).length +
              (staff.PHARMACIST || []).length +
              (staff.ACCOUNTANT || []).length
            }</strong></div>
            <div class="metric"><span>Patients</span><strong>${formatNumber(overview.patientTotal)}</strong></div>
            <div class="metric"><span>Appointments</span><strong>${formatNumber(overview.appointmentTotal)}</strong></div>
            <div class="metric"><span>Net Collected</span><strong style="color:var(--success);">${formatCurrency(fin.collectedRevenue)}</strong></div>
          </div>
        </article>
      </div>
    `;
  } else if (activeTab === "administrator") {
    tabContent = `
      <div class="data-panel" style="margin-bottom:16px;">
        <div class="sa-panel-head">
          <div>
            <h3>Create Hospital Administrator</h3>
            <span class="sa-panel-sub">Automatically assigns role <code>HOSPITAL_ADMIN</code> to <strong>${esc(h.name)}</strong> (${esc(h.code)}).</span>
          </div>
        </div>
        <form data-create-hospital-admin="${esc(h._id)}" class="admin-form">
          <label class="admin-field">
            <span>Full Name <b>*</b></span>
            <input type="text" name="name" required maxlength="100" placeholder="Dr. Ananya Sharma" />
          </label>
          <label class="admin-field">
            <span>Email Address <b>*</b></span>
            <input type="email" name="email" required placeholder="ananya.admin@hospital.org" />
          </label>
          <label class="admin-field">
            <span>Phone Number</span>
            <input type="text" name="phone" maxlength="20" placeholder="+91 98765 00001" />
          </label>
          <label class="admin-field">
            <span>Temporary Password <b>*</b> (min 8 chars)</span>
            <div style="display:flex;gap:8px;">
              <input type="text" name="password" id="sa-admin-temp-pwd" required minlength="8" maxlength="72" placeholder="Secure temporary password" />
              <button type="button" class="admin-button secondary" data-gen-pwd>Generate</button>
            </div>
          </label>
          <div class="form-actions">
            <button type="submit" class="admin-button primary">Create Hospital Admin</button>
          </div>
        </form>
      </div>

      <div class="data-panel">
        <h3>Assigned Hospital Administrators</h3>
        ${
          admins.length
            ? `<div class="table-scroll">
                <table class="data-table">
                  <thead>
                    <tr>
                      <th>Name</th>
                      <th>Email</th>
                      <th>Phone</th>
                      <th>Status</th>
                      <th>Created</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${admins
                      .map(
                        (a) => `
                      <tr>
                        <td><strong>${esc(a.name)}</strong></td>
                        <td>${esc(a.email)}</td>
                        <td>${esc(a.phone || "—")}</td>
                        <td>${statusBadge(a.isActive ? "ACTIVE" : "INACTIVE")}</td>
                        <td>${formatDate(a.createdAt)}</td>
                        <td>
                          <button type="button" class="admin-button ${a.isActive ? "danger" : "primary"} sa-btn-sm" data-toggle-admin="${esc(a._id)}" data-next-active="${!a.isActive}">
                            ${a.isActive ? "Deactivate" : "Activate"}
                          </button>
                        </td>
                      </tr>`
                      )
                      .join("")}
                  </tbody>
                </table>
              </div>`
            : `<section class="admin-state"><h2>No Hospital Admin assigned</h2><p>Use the form above to provision a Hospital Administrator for ${esc(h.name)}.</p></section>`
        }
      </div>
    `;
  } else if (activeTab === "doctors") {
    tabContent = `
      <div class="data-panel">
        <h3>Doctors (${doctors.length})</h3>
        ${
          doctors.length
            ? `<div class="table-scroll">
                <table class="data-table">
                  <thead>
                    <tr>
                      <th>Doctor</th>
                      <th>Specialisation</th>
                      <th>Registration #</th>
                      <th>Departments</th>
                      <th>Approval</th>
                      <th>Active</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${doctors
                      .map(
                        (d) => `
                      <tr>
                        <td><strong>${esc(d.userId?.name || "Unknown")}</strong><br><small style="color:var(--muted);">${esc(d.userId?.email || "")}</small></td>
                        <td>${esc(d.specialisation)}</td>
                        <td><code>${esc(d.registrationNumber)}</code></td>
                        <td>${esc((d.departmentIds || []).map((dep) => dep.name).join(", ") || "—")}</td>
                        <td>${statusBadge(d.approvalStatus)}</td>
                        <td>${statusBadge(d.isActive && d.userId?.isActive !== false ? "ACTIVE" : "INACTIVE")}</td>
                      </tr>`
                      )
                      .join("")}
                  </tbody>
                </table>
              </div>`
            : `<section class="admin-state"><h2>No doctors registered</h2><p>No doctor profiles exist in this hospital yet.</p></section>`
        }
      </div>
    `;
  } else if (activeTab === "nurses") {
    tabContent = `<div class="data-panel"><h3>Nurses</h3>${renderStaffTable(staff.NURSE, "Nurses")}</div>`;
  } else if (activeTab === "receptionists") {
    tabContent = `<div class="data-panel"><h3>Receptionists</h3>${renderStaffTable(staff.RECEPTIONIST, "Receptionists")}</div>`;
  } else if (activeTab === "lab_technicians") {
    tabContent = `<div class="data-panel"><h3>Laboratory Technicians</h3>${renderStaffTable(staff.LAB_TECHNICIAN, "Laboratory Technicians")}</div>`;
  } else if (activeTab === "pharmacists") {
    tabContent = `<div class="data-panel"><h3>Pharmacists</h3>${renderStaffTable(staff.PHARMACIST, "Pharmacists")}</div>`;
  } else if (activeTab === "accountants") {
    tabContent = `<div class="data-panel"><h3>Accountants</h3>${renderStaffTable(staff.ACCOUNTANT, "Accountants")}</div>`;
  } else if (activeTab === "patients") {
    tabContent = `
      <div class="data-panel">
        <div class="sa-panel-head">
          <div>
            <h3>Patients (Showing latest ${patients.length} of ${formatNumber(overview.patientTotal)})</h3>
            <span class="sa-panel-sub">Administrative patient index — sensitive clinical notes are omitted.</span>
          </div>
        </div>
        ${
          patients.length
            ? `<div class="table-scroll">
                <table class="data-table">
                  <thead>
                    <tr>
                      <th>MRN</th>
                      <th>Patient Name</th>
                      <th>Gender</th>
                      <th>Phone</th>
                      <th>Status</th>
                      <th>Registered</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${patients
                      .map(
                        (p) => `
                      <tr>
                        <td><code>${esc(p.mrn)}</code></td>
                        <td><strong>${esc(`${p.firstName} ${p.lastName || ""}`.trim())}</strong></td>
                        <td>${esc(p.gender)}</td>
                        <td>${esc(p.phone)}</td>
                        <td>${statusBadge(p.isActive ? "ACTIVE" : "INACTIVE")}</td>
                        <td>${formatDate(p.createdAt)}</td>
                      </tr>`
                      )
                      .join("")}
                  </tbody>
                </table>
              </div>`
            : `<section class="admin-state"><h2>No patients registered</h2><p>No patients are registered in this hospital yet.</p></section>`
        }
      </div>
    `;
  } else if (activeTab === "appointments") {
    tabContent = `
      <div class="data-panel">
        <div class="sa-panel-head">
          <div>
            <h3>Appointments (Latest ${appointments.length} of ${formatNumber(overview.appointmentTotal)})</h3>
            <span class="sa-panel-sub">Consultation schedule activity for this hospital</span>
          </div>
        </div>
        ${
          appointments.length
            ? `<div class="table-scroll">
                <table class="data-table">
                  <thead>
                    <tr>
                      <th>Date & Time</th>
                      <th>Patient</th>
                      <th>Doctor</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${appointments
                      .map(
                        (a) => `
                      <tr>
                        <td>${formatDateTime(a.startAt)}</td>
                        <td><strong>${esc(a.patientId ? `${a.patientId.firstName} ${a.patientId.lastName || ""}`.trim() : "—")}</strong> <small style="color:var(--muted);">${esc(a.patientId?.mrn || "")}</small></td>
                        <td>${esc(a.doctorId?.userId?.name || "—")} <small style="color:var(--muted);">${esc(a.doctorId?.specialisation || "")}</small></td>
                        <td>${statusBadge(a.status)}</td>
                      </tr>`
                      )
                      .join("")}
                  </tbody>
                </table>
              </div>`
            : `<section class="admin-state"><h2>No appointments</h2><p>No appointments have been scheduled at this hospital yet.</p></section>`
        }
      </div>
    `;
  } else if (activeTab === "financial") {
    tabContent = `
      <section class="metric-grid">
        <article class="metric" style="border-left:3px solid var(--success);">
          <span>Net Collected Revenue</span>
          <strong style="color:var(--success);">${formatCurrency(fin.collectedRevenue)}</strong>
          <small class="sa-kpi-sub">${formatNumber(fin.paymentCount)} payments</small>
        </article>
        <article class="metric">
          <span>Gross Collected</span>
          <strong>${formatCurrency(fin.grossCollected)}</strong>
        </article>
        <article class="metric" style="border-left:3px solid var(--error);">
          <span>Refund Totals</span>
          <strong style="color:var(--error);">${formatCurrency(fin.refundTotals)}</strong>
        </article>
        <article class="metric" style="border-left:3px solid var(--warning);">
          <span>Outstanding Balance</span>
          <strong style="color:var(--warning);">${formatCurrency(fin.outstandingBalance)}</strong>
          <small class="sa-kpi-sub">${formatNumber(fin.openInvoiceCount)} open invoices</small>
        </article>
      </section>
      <section class="sa-notice-banner" role="note">
        <strong>Expense Tracking Unavailable:</strong>
        <span>Expense tracking is not available for this hospital because no expense ledger exists.</span>
      </section>
      <article class="data-panel">
        <h3>Payment Method Breakdown</h3>
        ${renderHorizontalBarChart(fin.paymentMethodBreakdown || [], {
          labelKey: "method",
          subLabelKey: null,
          valueKey: "netAmount",
          color: "var(--primary)",
          formatValue: formatCurrency,
          emptyText: "No payments recorded for this hospital.",
        })}
      </article>
    `;
  }

  return `
    <section class="page-heading">
      <div>
        <div style="margin-bottom:6px;">
          <a href="/app/hospitals" data-admin-link style="font-size:13px;">&larr; Back to Hospitals</a>
        </div>
        <h2>${esc(h.name)} <code style="font-size:15px;vertical-align:middle;">${esc(h.code)}</code></h2>
        <p>${statusBadge(h.status)} ${statusBadge(h.isActive ? "ACTIVE" : "INACTIVE")} &nbsp;•&nbsp; ${esc(h.email)} &nbsp;•&nbsp; ${esc(h.phone)}</p>
      </div>
      <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
        <button type="button" class="admin-button primary" data-detail-create-admin>+ Create Hospital Admin</button>
        ${
          h.status === "PENDING"
            ? `<button type="button" class="admin-button secondary" data-detail-status="VERIFIED">Verify Hospital</button>`
            : h.status === "VERIFIED"
              ? `<button type="button" class="admin-button secondary" data-detail-status="SUSPENDED">Suspend Hospital</button>`
              : h.status === "SUSPENDED"
                ? `<button type="button" class="admin-button secondary" data-detail-status="VERIFIED">Reactivate Hospital</button>`
                : ""
        }
      </div>
    </section>

    <nav class="sa-tabs" aria-label="Hospital sections">
      ${tabs
        .map(
          ([key, label]) =>
            `<button type="button" class="sa-tab ${activeTab === key ? "active" : ""}" data-hosp-tab="${key}">${esc(label)}</button>`
        )
        .join("")}
    </nav>

    <div data-hosp-tab-panel>${tabContent}</div>
  `;
};

export const bindHospitalDetails = (hospitalId, overview, activeTab, onTabChange, onReload) => {
  const h = overview.hospital || {};
  document.querySelector("[data-detail-create-admin]")?.addEventListener("click", () => {
    openCreateHospitalAdminModal({
      hospitalId,
      hospitalName: h.name,
      hospitalCode: h.code,
      onSuccess: () => onReload(),
    });
  });

  document.querySelectorAll("[data-hosp-tab]").forEach((btn) => {
    btn.addEventListener("click", () => {
      onTabChange(btn.getAttribute("data-hosp-tab"));
    });
  });

  document.querySelector("[data-detail-status]")?.addEventListener("click", async (event) => {
    const status = event.currentTarget.getAttribute("data-detail-status");
    try {
      await api.patch(`/hospitals/${hospitalId}/status`, { status });
      showToast(`Hospital status updated to ${status}.`);
      onReload();
    } catch (err) {
      showToast(err.message, "error");
    }
  });

  document.querySelector("[data-gen-pwd]")?.addEventListener("click", () => {
    const input = document.getElementById("sa-admin-temp-pwd");
    if (input) input.value = generateTempPassword();
  });

  document
    .querySelector("[data-create-hospital-admin]")
    ?.addEventListener("submit", async (event) => {
      event.preventDefault();
      const fd = new FormData(event.currentTarget);
      const payload = {
        name: fd.get("name"),
        email: fd.get("email"),
        phone: fd.get("phone") || null,
        password: fd.get("password"),
      };
      try {
        await api.post(`/hospitals/${hospitalId}/admin`, payload);
        showToast("Hospital Administrator created successfully.");
        onReload();
      } catch (err) {
        showToast(err.message, "error");
      }
    });

  document.querySelectorAll("[data-toggle-admin]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const userId = btn.getAttribute("data-toggle-admin");
      const isActive = btn.getAttribute("data-next-active") === "true";
      try {
        await api.patch(`/users/${userId}/status`, { isActive });
        showToast(`Administrator ${isActive ? "activated" : "deactivated"}.`);
        onReload();
      } catch (err) {
        showToast(err.message, "error");
      }
    });
  });
};

export const fetchHospitalsList = async (filters = {}) => {
  const params = new URLSearchParams();
  if (filters.page) params.set("page", filters.page);
  if (filters.limit) params.set("limit", filters.limit);
  if (filters.search) params.set("search", filters.search);
  if (filters.status) params.set("status", filters.status);
  if (filters.isActive !== undefined && filters.isActive !== "") params.set("isActive", filters.isActive);
  return api.get(`/hospitals?${params.toString()}`);
};

export const fetchHospitalOverview = async (hospitalId) => api.get(`/hospitals/${hospitalId}/overview`);
