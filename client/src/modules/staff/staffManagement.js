import { api } from "../../core/api/apiClient.js";
import { showToast } from "../../components/common/Toast.js";
import { statusBadge } from "../../components/common/Table.js";
import { roleLabel } from "../../config/rolesConfig.js";

const esc = (val = "") => String(val ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

export const renderStaffView = (staff = [], departments = []) => {
  const roles = ["NURSE", "RECEPTIONIST", "LAB_TECHNICIAN", "PHARMACIST", "ACCOUNTANT"];

  return `
    <section class="page-heading">
      <div>
        <h2>Hospital Staff Management</h2>
        <p>Manage operational, nursing, technical and administrative personnel for your hospital.</p>
      </div>
    </section>

    <details class="create-panel" data-create-panel>
      <summary>Onboard new staff member</summary>
      <form data-create-staff class="admin-form">
        <div class="form-section-title">Account Credentials & Role</div>
        <label class="admin-field">
          <span>Full Name <b aria-hidden="true">*</b></span>
          <input name="name" required placeholder="Staff member's full name" />
        </label>
        <label class="admin-field">
          <span>Official Email <b aria-hidden="true">*</b></span>
          <input type="email" name="email" required placeholder="staff@hospital.org" />
        </label>
        <label class="admin-field">
          <span>Temporary Password <b aria-hidden="true">*</b></span>
          <input type="password" name="password" required placeholder="Min 8 characters" minlength="8" />
        </label>
        <label class="admin-field">
          <span>Phone Number</span>
          <input type="tel" name="phone" placeholder="+91 98765 00000" />
        </label>
        <label class="admin-field">
          <span>Assigned Role <b aria-hidden="true">*</b></span>
          <select name="role" required>
            <option value="">Select staff role</option>
            ${roles.map((r) => `<option value="${r}">${roleLabel(r)}</option>`).join("")}
          </select>
        </label>

        <div class="form-section-title">Staff Profile & Employment</div>
        <label class="admin-field">
          <span>Employee ID <b aria-hidden="true">*</b></span>
          <input name="employeeId" required placeholder="EMP-1001" uppercase style="text-transform:uppercase" />
        </label>
        <label class="admin-field">
          <span>Designation <b aria-hidden="true">*</b></span>
          <input name="designation" required placeholder="Senior Staff Nurse, Head Receptionist, etc." />
        </label>
        <label class="admin-field">
          <span>Department</span>
          <select name="departmentId">
            <option value="">No department assigned</option>
            ${departments.filter((d) => d.isActive).map((d) => `<option value="${d._id}">${esc(d.name)} (${esc(d.code)})</option>`).join("")}
          </select>
        </label>
        <label class="admin-field">
          <span>Employment Type</span>
          <select name="employmentType">
            <option value="FULL_TIME">Full Time</option>
            <option value="PART_TIME">Part Time</option>
            <option value="CONTRACT">Contract</option>
            <option value="TEMPORARY">Temporary</option>
          </select>
        </label>
        <label class="admin-field">
          <span>Joining Date</span>
          <input type="date" name="joiningDate" value="${new Date().toISOString().slice(0, 10)}" />
        </label>

        <div class="form-actions">
          <button type="submit" class="admin-button primary">Register staff account</button>
        </div>
      </form>
    </details>

    <section class="data-panel">
      <div class="admin-toolbar">
        <div class="table-search" style="margin-bottom:0;">
          <input type="search" placeholder="Search staff by name, employee ID, or designation..." data-staff-search />
        </div>
        <div class="admin-filters">
          <select data-staff-role-filter>
            <option value="ALL">All roles</option>
            ${roles.map((r) => `<option value="${r}">${roleLabel(r)}</option>`).join("")}
          </select>
          <select data-staff-dept-filter>
            <option value="ALL">All departments</option>
            ${departments.map((d) => `<option value="${d._id}">${esc(d.name)}</option>`).join("")}
          </select>
          <select data-staff-status-filter>
            <option value="ALL">All statuses</option>
            <option value="ACTIVE">Active only</option>
            <option value="INACTIVE">Inactive only</option>
          </select>
        </div>
      </div>

      <div data-staff-table-wrapper>
        ${renderStaffTable(staff)}
      </div>
    </section>

    <div data-staff-modal-container></div>
  `;
};

export const renderStaffTable = (staff = []) => {
  if (!staff.length) {
    return `<section class="admin-state"><h2>No staff found</h2><p>No staff records match the selected filter criteria.</p></section>`;
  }

  return `
    <div class="table-scroll">
      <table class="data-table">
        <thead>
          <tr>
            <th>Staff Member</th>
            <th>Role</th>
            <th>Employee ID</th>
            <th>Designation</th>
            <th>Department</th>
            <th>Employment</th>
            <th>Status</th>
            <th style="text-align:right">Actions</th>
          </tr>
        </thead>
        <tbody>
          ${staff.map((st) => {
            const userName = st.userId?.name || "Staff";
            const userEmail = st.userId?.email || "";
            const role = st.userId?.role || "";
            const deptName = st.departmentId?.name || "—";
            return `
              <tr data-staff-row="${st._id}">
                <td>
                  <strong>${esc(userName)}</strong>
                  ${userEmail ? `<small style="display:block;color:var(--muted);">${esc(userEmail)}</small>` : ""}
                </td>
                <td><span class="status-badge neutral">${esc(roleLabel(role))}</span></td>
                <td><code>${esc(st.employeeId)}</code></td>
                <td>${esc(st.designation)}</td>
                <td>${esc(deptName)}</td>
                <td><small>${esc(st.employmentType ? st.employmentType.replace(/_/g, " ") : "Full Time")}</small></td>
                <td>${statusBadge(st.isActive ? "ACTIVE" : "INACTIVE")}</td>
                <td style="text-align:right">
                  <div class="table-actions" style="justify-content:flex-end;">
                    <button type="button" class="admin-action-btn" data-action="view" data-id="${st._id}">Details</button>
                    <button type="button" class="admin-action-btn primary" data-action="edit" data-id="${st._id}">Edit</button>
                    <button type="button" class="admin-action-btn ${st.isActive ? "danger" : "success"}" data-action="toggle-status" data-id="${st._id}" data-active="${st.isActive}">
                      ${st.isActive ? "Deactivate" : "Activate"}
                    </button>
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

export const bindStaffView = (initialStaff, departments, reload) => {
  let currentList = [...initialStaff];
  const tableWrapper = document.querySelector("[data-staff-table-wrapper]");
  const searchInput = document.querySelector("[data-staff-search]");
  const roleFilter = document.querySelector("[data-staff-role-filter]");
  const deptFilter = document.querySelector("[data-staff-dept-filter]");
  const statusFilter = document.querySelector("[data-staff-status-filter]");
  const modalContainer = document.querySelector("[data-staff-modal-container]");

  const applyFilters = () => {
    const term = (searchInput?.value || "").trim().toLowerCase();
    const role = roleFilter?.value || "ALL";
    const deptId = deptFilter?.value || "ALL";
    const status = statusFilter?.value || "ALL";

    const filtered = currentList.filter((st) => {
      const name = st.userId?.name || "";
      const email = st.userId?.email || "";
      const matchQuery = !term || name.toLowerCase().includes(term) || email.toLowerCase().includes(term) || st.employeeId.toLowerCase().includes(term) || st.designation.toLowerCase().includes(term);
      const matchRole = role === "ALL" || st.userId?.role === role;
      const matchDept = deptId === "ALL" || String(st.departmentId?._id || st.departmentId) === deptId;
      const matchStatus = status === "ALL" || (status === "ACTIVE" && st.isActive) || (status === "INACTIVE" && !st.isActive);
      return matchQuery && matchRole && matchDept && matchStatus;
    });

    if (tableWrapper) tableWrapper.innerHTML = renderStaffTable(filtered);
    bindTableActions();
  };

  const bindTableActions = () => {
    document.querySelectorAll("[data-staff-row] button[data-action]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const action = btn.dataset.action;
        const id = btn.dataset.id;
        const st = currentList.find((s) => s._id === id);
        if (!st) return;

        if (action === "view") {
          modalContainer.innerHTML = `
            <div class="admin-modal-backdrop" data-modal-close>
              <div class="admin-modal-content" onclick="event.stopPropagation()">
                <div class="admin-modal-header">
                  <h3>Staff Details — ${esc(st.userId?.name || "Staff")}</h3>
                  <button class="admin-modal-close" data-modal-close>&times;</button>
                </div>
                <div class="admin-details-grid">
                  <div class="admin-detail-item"><label>Full Name</label><span>${esc(st.userId?.name || "—")}</span></div>
                  <div class="admin-detail-item"><label>Assigned Role</label><span>${esc(roleLabel(st.userId?.role))}</span></div>
                  <div class="admin-detail-item"><label>Employee ID</label><span><code>${esc(st.employeeId)}</code></span></div>
                  <div class="admin-detail-item"><label>Designation</label><span>${esc(st.designation)}</span></div>
                  <div class="admin-detail-item"><label>Department</label><span>${esc(st.departmentId?.name || "None assigned")}</span></div>
                  <div class="admin-detail-item"><label>Employment Type</label><span>${esc(st.employmentType ? st.employmentType.replace(/_/g, " ") : "Full Time")}</span></div>
                  <div class="admin-detail-item"><label>Email</label><span>${esc(st.userId?.email || "—")}</span></div>
                  <div class="admin-detail-item"><label>Phone</label><span>${esc(st.userId?.phone || "—")}</span></div>
                  <div class="admin-detail-item"><label>Joining Date</label><span>${st.joiningDate ? new Date(st.joiningDate).toLocaleDateString() : "—"}</span></div>
                  <div class="admin-detail-item"><label>Operational Status</label><div>${statusBadge(st.isActive ? "ACTIVE" : "INACTIVE")}</div></div>
                </div>
                <div class="form-actions" style="margin-top:20px;">
                  <button class="admin-button secondary" data-modal-close>Close</button>
                </div>
              </div>
            </div>
          `;
          modalContainer.querySelectorAll("[data-modal-close]").forEach((c) => c.addEventListener("click", () => { modalContainer.innerHTML = ""; }));
        } else if (action === "edit") {
          const currentDeptId = st.departmentId?._id || st.departmentId || "";
          modalContainer.innerHTML = `
            <div class="admin-modal-backdrop" data-modal-close>
              <div class="admin-modal-content" onclick="event.stopPropagation()">
                <div class="admin-modal-header">
                  <h3>Edit Staff Profile</h3>
                  <button class="admin-modal-close" data-modal-close>&times;</button>
                </div>
                <form data-edit-staff-form class="admin-form">
                  <label class="admin-field">
                    <span>Employee ID <b aria-hidden="true">*</b></span>
                    <input name="employeeId" value="${esc(st.employeeId)}" required uppercase style="text-transform:uppercase" />
                  </label>
                  <label class="admin-field">
                    <span>Designation <b aria-hidden="true">*</b></span>
                    <input name="designation" value="${esc(st.designation)}" required />
                  </label>
                  <label class="admin-field">
                    <span>Department</span>
                    <select name="departmentId">
                      <option value="">No department assigned</option>
                      ${departments.filter((d) => d.isActive).map((d) => `<option value="${d._id}" ${String(d._id) === String(currentDeptId) ? "selected" : ""}>${esc(d.name)} (${esc(d.code)})</option>`).join("")}
                    </select>
                  </label>
                  <label class="admin-field">
                    <span>Employment Type</span>
                    <select name="employmentType">
                      <option value="FULL_TIME" ${st.employmentType === "FULL_TIME" ? "selected" : ""}>Full Time</option>
                      <option value="PART_TIME" ${st.employmentType === "PART_TIME" ? "selected" : ""}>Part Time</option>
                      <option value="CONTRACT" ${st.employmentType === "CONTRACT" ? "selected" : ""}>Contract</option>
                      <option value="TEMPORARY" ${st.employmentType === "TEMPORARY" ? "selected" : ""}>Temporary</option>
                    </select>
                  </label>
                  <label class="admin-field">
                    <span>Joining Date</span>
                    <input type="date" name="joiningDate" value="${st.joiningDate ? new Date(st.joiningDate).toISOString().slice(0, 10) : ""}" />
                  </label>
                  <div class="form-actions">
                    <button type="button" class="admin-button secondary" data-modal-close>Cancel</button>
                    <button type="submit" class="admin-button primary">Update staff profile</button>
                  </div>
                </form>
              </div>
            </div>
          `;
          modalContainer.querySelectorAll("[data-modal-close]").forEach((c) => c.addEventListener("click", () => { modalContainer.innerHTML = ""; }));
          modalContainer.querySelector("[data-edit-staff-form]").addEventListener("submit", async (e) => {
            e.preventDefault();
            const fd = new FormData(e.target);
            try {
              await api.patch(`/staff/${st._id}`, {
                employeeId: fd.get("employeeId").trim().toUpperCase(),
                designation: fd.get("designation").trim(),
                departmentId: fd.get("departmentId") || null,
                employmentType: fd.get("employmentType"),
                joiningDate: fd.get("joiningDate") || null,
              });
              showToast("Staff profile updated.");
              modalContainer.innerHTML = "";
              reload();
            } catch (err) {
              showToast(err.message || "Failed to update staff", "error");
            }
          });
        } else if (action === "toggle-status") {
          const isActive = btn.dataset.active === "true";
          const newStatus = !isActive;
          if (confirm(`Are you sure you want to ${newStatus ? "activate" : "deactivate"} ${st.userId?.name || "this staff member"}?`)) {
            try {
              await api.patch(`/staff/${st._id}/status`, { isActive: newStatus });
              showToast(`Staff member ${newStatus ? "activated" : "deactivated"}.`);
              reload();
            } catch (err) {
              showToast(err.message || "Failed to change staff status", "error");
            }
          }
        }
      });
    });
  };

  searchInput?.addEventListener("input", applyFilters);
  roleFilter?.addEventListener("change", applyFilters);
  deptFilter?.addEventListener("change", applyFilters);
  statusFilter?.addEventListener("change", applyFilters);
  bindTableActions();

  // Create staff
  document.querySelector("[data-create-staff]")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const form = e.target;
    const fd = new FormData(form);

    try {
      // 1. Create User account
      const accountRes = await api.post("/auth/accounts", {
        name: fd.get("name").trim(),
        email: fd.get("email").trim(),
        password: fd.get("password"),
        phone: fd.get("phone").trim(),
        role: fd.get("role"),
      });

      const userId = accountRes.user?._id || accountRes.user?.id;
      if (!userId) throw new Error("Could not create user account for staff");

      // 2. Create Staff profile
      await api.post("/staff", {
        userId,
        employeeId: fd.get("employeeId").trim().toUpperCase(),
        designation: fd.get("designation").trim(),
        departmentId: fd.get("departmentId") || undefined,
        employmentType: fd.get("employmentType"),
        joiningDate: fd.get("joiningDate") || undefined,
      });

      showToast("Staff account and profile created successfully.");
      form.reset();
      reload();
    } catch (err) {
      showToast(err.message || "Failed to onboard staff member", "error");
    }
  });
};
