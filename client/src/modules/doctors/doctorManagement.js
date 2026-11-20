import { api } from "../../core/api/apiClient.js";
import { showToast } from "../../components/common/Toast.js";
import { statusBadge } from "../../components/common/Table.js";

const esc = (val = "") => String(val ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

export const renderDoctorsView = (doctors = [], departments = [], role = "HOSPITAL_ADMIN") => {
  const isHospitalAdmin = role === "HOSPITAL_ADMIN";
  const specs = [...new Set(doctors.map((d) => d.specialisation).filter(Boolean))];

  return `
    <section class="page-heading">
      <div>
        <h2>Doctor Directory & Management</h2>
        <p>Review accredited medical practitioners, manage clinical profiles and departmental assignments.</p>
      </div>
    </section>

    ${isHospitalAdmin ? `
      <details class="create-panel" data-create-panel>
        <summary>Onboard new doctor</summary>
        <form data-create-doctor class="admin-form">
          <div class="form-section-title">Step 1: User Account Credentials</div>
          <label class="admin-field">
            <span>Doctor Full Name <b aria-hidden="true">*</b></span>
            <input name="name" required placeholder="Dr. Jane Smith" />
          </label>
          <label class="admin-field">
            <span>Doctor Email <b aria-hidden="true">*</b></span>
            <input type="email" name="email" required placeholder="doctor@hospital.org" />
          </label>
          <label class="admin-field">
            <span>Temporary Password <b aria-hidden="true">*</b></span>
            <input type="password" name="password" required placeholder="Min 8 characters" minlength="8" />
          </label>
          <label class="admin-field">
            <span>Contact Phone</span>
            <input type="tel" name="phone" placeholder="+91 98765 43210" />
          </label>

          <div class="form-section-title">Step 2: Medical Accreditation & Profile</div>
          <label class="admin-field">
            <span>Medical Registration Number <b aria-hidden="true">*</b></span>
            <input name="registrationNumber" required placeholder="MCI-12345" uppercase style="text-transform:uppercase" />
          </label>
          <label class="admin-field">
            <span>Primary Specialisation <b aria-hidden="true">*</b></span>
            <input name="specialisation" required placeholder="Cardiology, Pediatrics, etc." />
          </label>
          <label class="admin-field">
            <span>Assigned Department(s)</span>
            <select name="departmentIds" multiple style="height:76px;">
              ${departments.filter((d) => d.isActive).map((d) => `<option value="${d._id}">${esc(d.name)} (${esc(d.code)})</option>`).join("")}
            </select>
          </label>
          <label class="admin-field">
            <span>Qualifications (comma-separated)</span>
            <input name="qualifications" placeholder="MBBS, MD, DM" />
          </label>
          <label class="admin-field">
            <span>Experience (Years)</span>
            <input type="number" name="experienceYears" min="0" value="0" />
          </label>
          <label class="admin-field">
            <span>Consultation Fee (₹)</span>
            <input type="number" name="consultationFee" min="0" value="500" />
          </label>
          <label class="admin-field" style="grid-column:1/-1;">
            <span>Professional Biography</span>
            <textarea name="bio" placeholder="Clinical background, specialist interests, research"></textarea>
          </label>

          <div class="form-actions">
            <button type="submit" class="admin-button primary">Register and create doctor profile</button>
          </div>
        </form>
      </details>
    ` : ""}

    <section class="data-panel">
      <div class="admin-toolbar">
        <div class="table-search" style="margin-bottom:0;">
          <input type="search" placeholder="Search by doctor name, specialisation, or registration..." data-doc-search />
        </div>
        <div class="admin-filters">
          <select data-doc-spec-filter>
            <option value="ALL">All specialisations</option>
            ${specs.map((s) => `<option value="${esc(s)}">${esc(s)}</option>`).join("")}
          </select>
          <select data-doc-approval-filter>
            <option value="ALL">All approvals</option>
            <option value="APPROVED">Approved</option>
            <option value="PENDING">Pending approval</option>
            <option value="REJECTED">Rejected</option>
          </select>
          <select data-doc-status-filter>
            <option value="ALL">All statuses</option>
            <option value="ACTIVE">Active only</option>
            <option value="INACTIVE">Inactive only</option>
          </select>
        </div>
      </div>

      <div data-doc-table-wrapper>
        ${renderDoctorsTable(doctors, isHospitalAdmin)}
      </div>
    </section>

    <div data-doc-modal-container></div>
  `;
};

export const renderDoctorsTable = (doctors = [], isHospitalAdmin = true) => {
  if (!doctors.length) {
    return `<section class="admin-state"><h2>No doctors found</h2><p>No medical staff records match the current criteria.</p></section>`;
  }

  return `
    <div class="table-scroll">
      <table class="data-table">
        <thead>
          <tr>
            <th>Doctor</th>
            <th>Specialisation</th>
            <th>Registration #</th>
            <th>Departments</th>
            <th>Fee</th>
            <th>Approval</th>
            <th>Status</th>
            <th style="text-align:right">Actions</th>
          </tr>
        </thead>
        <tbody>
          ${doctors.map((doc) => {
            const userName = doc.userId?.name || "Doctor";
            const userEmail = doc.userId?.email || "";
            const depts = (doc.departmentIds || []).map((d) => d.name || d.code).join(", ") || "—";
            return `
              <tr data-doc-row="${doc._id}">
                <td>
                  <strong>${esc(userName)}</strong>
                  ${userEmail ? `<small style="display:block;color:var(--muted);">${esc(userEmail)}</small>` : ""}
                </td>
                <td>${esc(doc.specialisation)}</td>
                <td><code>${esc(doc.registrationNumber)}</code></td>
                <td><small>${esc(depts)}</small></td>
                <td>₹${doc.consultationFee ?? 0}</td>
                <td>${statusBadge(doc.approvalStatus || "PENDING")}</td>
                <td>${statusBadge(doc.isActive ? "ACTIVE" : "INACTIVE")}</td>
                <td style="text-align:right">
                  <div class="table-actions" style="justify-content:flex-end;">
                    <button type="button" class="admin-action-btn" data-action="view" data-id="${doc._id}">Details</button>
                    ${isHospitalAdmin ? `
                      <button type="button" class="admin-action-btn primary" data-action="edit" data-id="${doc._id}">Edit</button>
                      <button type="button" class="admin-action-btn warning" data-action="approval" data-id="${doc._id}">Approval</button>
                      <button type="button" class="admin-action-btn ${doc.isActive ? "danger" : "success"}" data-action="toggle-status" data-id="${doc._id}" data-active="${doc.isActive}">
                        ${doc.isActive ? "Deactivate" : "Activate"}
                      </button>
                      <a href="/app/schedules?doctorId=${doc._id}" data-admin-link class="admin-action-btn" title="Manage schedule">Schedule</a>
                    ` : ""}
                  </div>
                </td>
              </tr>
            `;
          }).join("")}
        </tbody>
      </table>
    </div>
  `;
};

export const bindDoctorsView = (initialDoctors, departments, role, reload) => {
  let currentList = [...initialDoctors];
  const isHospitalAdmin = role === "HOSPITAL_ADMIN";
  const tableWrapper = document.querySelector("[data-doc-table-wrapper]");
  const searchInput = document.querySelector("[data-doc-search]");
  const specFilter = document.querySelector("[data-doc-spec-filter]");
  const approvalFilter = document.querySelector("[data-doc-approval-filter]");
  const statusFilter = document.querySelector("[data-doc-status-filter]");
  const modalContainer = document.querySelector("[data-doc-modal-container]");

  const applyFilters = () => {
    const term = (searchInput?.value || "").trim().toLowerCase();
    const spec = specFilter?.value || "ALL";
    const approval = approvalFilter?.value || "ALL";
    const status = statusFilter?.value || "ALL";

    const filtered = currentList.filter((doc) => {
      const name = doc.userId?.name || "";
      const email = doc.userId?.email || "";
      const matchQuery = !term || name.toLowerCase().includes(term) || email.toLowerCase().includes(term) || doc.registrationNumber.toLowerCase().includes(term) || doc.specialisation.toLowerCase().includes(term);
      const matchSpec = spec === "ALL" || doc.specialisation === spec;
      const matchApproval = approval === "ALL" || doc.approvalStatus === approval;
      const matchStatus = status === "ALL" || (status === "ACTIVE" && doc.isActive) || (status === "INACTIVE" && !doc.isActive);
      return matchQuery && matchSpec && matchApproval && matchStatus;
    });

    if (tableWrapper) tableWrapper.innerHTML = renderDoctorsTable(filtered, isHospitalAdmin);
    bindTableActions();
  };

  const bindTableActions = () => {
    document.querySelectorAll("[data-doc-row] button[data-action]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const action = btn.dataset.action;
        const id = btn.dataset.id;
        const doc = currentList.find((d) => d._id === id);
        if (!doc) return;

        if (action === "view") {
          const depts = (doc.departmentIds || []).map((d) => d.name).join(", ") || "None assigned";
          const quals = (doc.qualifications || []).join(", ") || "None specified";
          modalContainer.innerHTML = `
            <div class="admin-modal-backdrop" data-modal-close>
              <div class="admin-modal-content" onclick="event.stopPropagation()">
                <div class="admin-modal-header">
                  <h3>Doctor Details — ${esc(doc.userId?.name || "Doctor")}</h3>
                  <button class="admin-modal-close" data-modal-close>&times;</button>
                </div>
                <div class="admin-details-grid">
                  <div class="admin-detail-item"><label>Registration Number</label><span><code>${esc(doc.registrationNumber)}</code></span></div>
                  <div class="admin-detail-item"><label>Specialisation</label><span>${esc(doc.specialisation)}</span></div>
                  <div class="admin-detail-item"><label>Approval Status</label><div>${statusBadge(doc.approvalStatus || "PENDING")}</div></div>
                  <div class="admin-detail-item"><label>Active Status</label><div>${statusBadge(doc.isActive ? "ACTIVE" : "INACTIVE")}</div></div>
                  <div class="admin-detail-item"><label>Email</label><span>${esc(doc.userId?.email || "—")}</span></div>
                  <div class="admin-detail-item"><label>Phone</label><span>${esc(doc.userId?.phone || "—")}</span></div>
                  <div class="admin-detail-item"><label>Experience</label><span>${doc.experienceYears || 0} years</span></div>
                  <div class="admin-detail-item"><label>Consultation Fee</label><span>₹${doc.consultationFee || 0}</span></div>
                  <div class="admin-detail-item" style="grid-column:1/-1;"><label>Assigned Departments</label><span>${esc(depts)}</span></div>
                  <div class="admin-detail-item" style="grid-column:1/-1;"><label>Qualifications</label><span>${esc(quals)}</span></div>
                  <div class="admin-detail-item" style="grid-column:1/-1;"><label>Bio</label><div>${esc(doc.bio || "No professional biography recorded.")}</div></div>
                </div>
                <div class="form-actions" style="margin-top:20px;">
                  ${isHospitalAdmin ? `<a href="/app/schedules?doctorId=${doc._id}" data-admin-link class="admin-button primary" style="margin-right:auto;text-decoration:none;display:inline-flex;align-items:center;">Manage Schedule</a>` : ""}
                  <button class="admin-button secondary" data-modal-close>Close</button>
                </div>
              </div>
            </div>
          `;
          modalContainer.querySelectorAll("[data-modal-close]").forEach((c) => c.addEventListener("click", () => { modalContainer.innerHTML = ""; }));
          modalContainer.querySelector("[data-admin-link]")?.addEventListener("click", () => { modalContainer.innerHTML = ""; });
        } else if (action === "edit") {
          const selectedDeptIds = (doc.departmentIds || []).map((d) => (d._id || d).toString());
          modalContainer.innerHTML = `
            <div class="admin-modal-backdrop" data-modal-close>
              <div class="admin-modal-content" onclick="event.stopPropagation()">
                <div class="admin-modal-header">
                  <h3>Edit Doctor Profile</h3>
                  <button class="admin-modal-close" data-modal-close>&times;</button>
                </div>
                <form data-edit-doc-form class="admin-form">
                  <label class="admin-field">
                    <span>Registration Number <b aria-hidden="true">*</b></span>
                    <input name="registrationNumber" value="${esc(doc.registrationNumber)}" required uppercase style="text-transform:uppercase" />
                  </label>
                  <label class="admin-field">
                    <span>Specialisation <b aria-hidden="true">*</b></span>
                    <input name="specialisation" value="${esc(doc.specialisation)}" required />
                  </label>
                  <label class="admin-field" style="grid-column:1/-1;">
                    <span>Assigned Departments</span>
                    <select name="departmentIds" multiple style="height:80px;">
                      ${departments.filter((d) => d.isActive).map((d) => `<option value="${d._id}" ${selectedDeptIds.includes(d._id.toString()) ? "selected" : ""}>${esc(d.name)} (${esc(d.code)})</option>`).join("")}
                    </select>
                  </label>
                  <label class="admin-field">
                    <span>Qualifications (comma-separated)</span>
                    <input name="qualifications" value="${esc((doc.qualifications || []).join(", "))}" />
                  </label>
                  <label class="admin-field">
                    <span>Experience (Years)</span>
                    <input type="number" name="experienceYears" min="0" value="${doc.experienceYears ?? 0}" />
                  </label>
                  <label class="admin-field">
                    <span>Consultation Fee (₹)</span>
                    <input type="number" name="consultationFee" min="0" value="${doc.consultationFee ?? 0}" />
                  </label>
                  <label class="admin-field" style="grid-column:1/-1;">
                    <span>Bio</span>
                    <textarea name="bio">${esc(doc.bio || "")}</textarea>
                  </label>
                  <div class="form-actions">
                    <button type="button" class="admin-button secondary" data-modal-close>Cancel</button>
                    <button type="submit" class="admin-button primary">Update doctor profile</button>
                  </div>
                </form>
              </div>
            </div>
          `;
          modalContainer.querySelectorAll("[data-modal-close]").forEach((c) => c.addEventListener("click", () => { modalContainer.innerHTML = ""; }));
          modalContainer.querySelector("[data-edit-doc-form]").addEventListener("submit", async (e) => {
            e.preventDefault();
            const fd = new FormData(e.target);
            const deptSelect = e.target.querySelector("select[name='departmentIds']");
            const deptIds = Array.from(deptSelect.selectedOptions).map((o) => o.value);
            const quals = fd.get("qualifications").split(",").map((q) => q.trim()).filter(Boolean);

            try {
              await api.patch(`/doctors/${doc._id}`, {
                registrationNumber: fd.get("registrationNumber").trim().toUpperCase(),
                specialisation: fd.get("specialisation").trim(),
                departmentIds: deptIds,
                qualifications: quals,
                experienceYears: Number(fd.get("experienceYears")) || 0,
                consultationFee: Number(fd.get("consultationFee")) || 0,
                bio: fd.get("bio").trim(),
              });
              showToast("Doctor profile updated.");
              modalContainer.innerHTML = "";
              reload();
            } catch (err) {
              showToast(err.message || "Failed to update doctor", "error");
            }
          });
        } else if (action === "approval") {
          modalContainer.innerHTML = `
            <div class="admin-modal-backdrop" data-modal-close>
              <div class="admin-modal-content" onclick="event.stopPropagation()" style="max-width:440px;">
                <div class="admin-modal-header">
                  <h3>Doctor Accreditation Approval</h3>
                  <button class="admin-modal-close" data-modal-close>&times;</button>
                </div>
                <p>Set clinical accreditation status for <strong>${esc(doc.userId?.name || "Doctor")}</strong> (Registration: <code>${esc(doc.registrationNumber)}</code>).</p>
                <form data-approval-form class="admin-form" style="grid-template-columns:1fr;">
                  <label class="admin-field">
                    <span>Accreditation Status</span>
                    <select name="approvalStatus">
                      <option value="APPROVED" ${doc.approvalStatus === "APPROVED" ? "selected" : ""}>Approved (Eligible for scheduling and consultations)</option>
                      <option value="PENDING" ${doc.approvalStatus === "PENDING" ? "selected" : ""}>Pending (Under credential verification)</option>
                      <option value="REJECTED" ${doc.approvalStatus === "REJECTED" ? "selected" : ""}>Rejected (Accreditation denied)</option>
                    </select>
                  </label>
                  <div class="form-actions">
                    <button type="button" class="admin-button secondary" data-modal-close>Cancel</button>
                    <button type="submit" class="admin-button primary">Set approval status</button>
                  </div>
                </form>
              </div>
            </div>
          `;
          modalContainer.querySelectorAll("[data-modal-close]").forEach((c) => c.addEventListener("click", () => { modalContainer.innerHTML = ""; }));
          modalContainer.querySelector("[data-approval-form]").addEventListener("submit", async (e) => {
            e.preventDefault();
            const fd = new FormData(e.target);
            const status = fd.get("approvalStatus");
            try {
              await api.patch(`/doctors/${doc._id}/status`, { approvalStatus: status });
              showToast(`Doctor approval set to ${status}.`);
              modalContainer.innerHTML = "";
              reload();
            } catch (err) {
              showToast(err.message || "Failed to update approval", "error");
            }
          });
        } else if (action === "toggle-status") {
          const isActive = btn.dataset.active === "true";
          const newStatus = !isActive;
          if (confirm(`Are you sure you want to ${newStatus ? "activate" : "deactivate"} Dr. ${doc.userId?.name || ""}?`)) {
            try {
              await api.patch(`/doctors/${doc._id}/status`, { isActive: newStatus });
              showToast(`Doctor ${newStatus ? "activated" : "deactivated"}.`);
              reload();
            } catch (err) {
              showToast(err.message || "Failed to change doctor status", "error");
            }
          }
        }
      });
    });
  };

  searchInput?.addEventListener("input", applyFilters);
  specFilter?.addEventListener("change", applyFilters);
  approvalFilter?.addEventListener("change", applyFilters);
  statusFilter?.addEventListener("change", applyFilters);
  bindTableActions();

  // Onboard doctor form
  document.querySelector("[data-create-doctor]")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const form = e.target;
    const fd = new FormData(form);
    const deptSelect = form.querySelector("select[name='departmentIds']");
    const deptIds = Array.from(deptSelect.selectedOptions).map((o) => o.value);
    const quals = fd.get("qualifications").split(",").map((q) => q.trim()).filter(Boolean);

    try {
      // 1. Create User account
      const accountRes = await api.post("/auth/accounts", {
        name: fd.get("name").trim(),
        email: fd.get("email").trim(),
        password: fd.get("password"),
        phone: fd.get("phone").trim(),
        role: "DOCTOR",
      });

      const userId = accountRes.user?._id || accountRes.user?.id;
      if (!userId) throw new Error("Could not create user account for doctor");

      // 2. Create Doctor profile
      await api.post("/doctors", {
        userId,
        registrationNumber: fd.get("registrationNumber").trim().toUpperCase(),
        specialisation: fd.get("specialisation").trim(),
        departmentIds: deptIds,
        qualifications: quals,
        experienceYears: Number(fd.get("experienceYears")) || 0,
        consultationFee: Number(fd.get("consultationFee")) || 0,
        bio: fd.get("bio").trim(),
      });

      showToast("Doctor account and clinical profile created successfully.");
      form.reset();
      reload();
    } catch (err) {
      showToast(err.message || "Failed to onboard doctor", "error");
    }
  });
};
