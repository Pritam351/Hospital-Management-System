import { api } from "../../core/api/apiClient.js";
import { showToast } from "../../components/common/Toast.js";
import { statusBadge } from "../../components/common/Table.js";
import { field } from "../../components/forms/FormField.js";

const esc = (val = "") => String(val ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

export const renderDepartmentsView = (departments = []) => {
  return `
    <section class="page-heading">
      <div>
        <h2>Department Management</h2>
        <p>Organize clinical and administrative units across your hospital.</p>
      </div>
    </section>

    <details class="create-panel" data-create-panel>
      <summary>Create new department</summary>
      <form data-create-department class="admin-form">
        <label class="admin-field">
          <span>Department name <b aria-hidden="true">*</b></span>
          <input name="name" required placeholder="e.g. Cardiology" />
        </label>
        <label class="admin-field">
          <span>Department code <b aria-hidden="true">*</b></span>
          <input name="code" required uppercase placeholder="e.g. CARD" maxlength="20" style="text-transform:uppercase" />
        </label>
        <label class="admin-field" style="grid-column:1/-1;">
          <span>Description</span>
          <textarea name="description" placeholder="Department responsibilities, specialty care or operational scope"></textarea>
        </label>
        <div class="form-actions">
          <button type="submit" class="admin-button primary">Create department</button>
        </div>
      </form>
    </details>

    <section class="data-panel">
      <div class="admin-toolbar">
        <div class="table-search" style="margin-bottom:0;">
          <input type="search" placeholder="Search departments by name or code..." data-dept-search />
        </div>
        <div class="admin-filters">
          <select data-dept-status-filter>
            <option value="ALL">All statuses</option>
            <option value="ACTIVE">Active only</option>
            <option value="INACTIVE">Inactive only</option>
          </select>
        </div>
      </div>

      <div data-dept-table-wrapper>
        ${renderDepartmentsTable(departments)}
      </div>
    </section>

    <div data-dept-modal-container></div>
  `;
};

export const renderDepartmentsTable = (items = []) => {
  if (!items.length) {
    return `<section class="admin-state"><h2>No departments found</h2><p>No matching departments were found for your query.</p></section>`;
  }

  return `
    <div class="table-scroll">
      <table class="data-table">
        <thead>
          <tr>
            <th>Department</th>
            <th>Code</th>
            <th>Description</th>
            <th>Status</th>
            <th>Created</th>
            <th style="text-align:right">Actions</th>
          </tr>
        </thead>
        <tbody>
          ${items.map((dept) => `
            <tr data-dept-row="${dept._id}">
              <td><strong>${esc(dept.name)}</strong></td>
              <td><code>${esc(dept.code)}</code></td>
              <td><span title="${esc(dept.description)}">${esc((dept.description || "—").length > 45 ? dept.description.slice(0, 45) + "…" : dept.description || "—")}</span></td>
              <td>${statusBadge(dept.isActive ? "ACTIVE" : "INACTIVE")}</td>
              <td>${dept.createdAt ? new Date(dept.createdAt).toLocaleDateString() : "—"}</td>
              <td style="text-align:right">
                <div class="table-actions" style="justify-content:flex-end;">
                  <button type="button" class="admin-action-btn" data-action="view" data-id="${dept._id}">View</button>
                  <button type="button" class="admin-action-btn primary" data-action="edit" data-id="${dept._id}">Edit</button>
                  <button type="button" class="admin-action-btn ${dept.isActive ? "danger" : "success"}" data-action="toggle-status" data-id="${dept._id}" data-active="${dept.isActive}">
                    ${dept.isActive ? "Deactivate" : "Activate"}
                  </button>
                </div>
              </td>
            </tr>
          `).join("")}
        </tbody>
      </table>
    </div>
  `;
};

export const bindDepartmentsView = (initialDepartments, reload) => {
  let currentList = [...initialDepartments];
  const tableWrapper = document.querySelector("[data-dept-table-wrapper]");
  const searchInput = document.querySelector("[data-dept-search]");
  const statusFilter = document.querySelector("[data-dept-status-filter]");
  const modalContainer = document.querySelector("[data-dept-modal-container]");

  const applyFilters = () => {
    const term = (searchInput?.value || "").trim().toLowerCase();
    const status = statusFilter?.value || "ALL";

    const filtered = currentList.filter((dept) => {
      const matchQuery = !term || dept.name.toLowerCase().includes(term) || dept.code.toLowerCase().includes(term) || (dept.description || "").toLowerCase().includes(term);
      const matchStatus = status === "ALL" || (status === "ACTIVE" && dept.isActive) || (status === "INACTIVE" && !dept.isActive);
      return matchQuery && matchStatus;
    });

    if (tableWrapper) tableWrapper.innerHTML = renderDepartmentsTable(filtered);
    bindTableActions();
  };

  const bindTableActions = () => {
    document.querySelectorAll("[data-dept-row] button[data-action]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const action = btn.dataset.action;
        const id = btn.dataset.id;
        const dept = currentList.find((d) => d._id === id);
        if (!dept) return;

        if (action === "view") {
          modalContainer.innerHTML = `
            <div class="admin-modal-backdrop" data-modal-close>
              <div class="admin-modal-content" onclick="event.stopPropagation()">
                <div class="admin-modal-header">
                  <h3>Department Details</h3>
                  <button class="admin-modal-close" data-modal-close>&times;</button>
                </div>
                <div class="admin-details-grid">
                  <div class="admin-detail-item"><label>Department Name</label><span>${esc(dept.name)}</span></div>
                  <div class="admin-detail-item"><label>Department Code</label><span><code>${esc(dept.code)}</code></span></div>
                  <div class="admin-detail-item"><label>Operational Status</label><div>${statusBadge(dept.isActive ? "ACTIVE" : "INACTIVE")}</div></div>
                  <div class="admin-detail-item"><label>Created At</label><span>${dept.createdAt ? new Date(dept.createdAt).toLocaleString() : "—"}</span></div>
                  <div class="admin-detail-item" style="grid-column:1/-1;"><label>Description</label><div>${esc(dept.description || "No description recorded.")}</div></div>
                </div>
                <div class="form-actions" style="margin-top:20px;">
                  <button class="admin-button secondary" data-modal-close>Close</button>
                </div>
              </div>
            </div>
          `;
          modalContainer.querySelectorAll("[data-modal-close]").forEach((c) => c.addEventListener("click", () => { modalContainer.innerHTML = ""; }));
        } else if (action === "edit") {
          modalContainer.innerHTML = `
            <div class="admin-modal-backdrop" data-modal-close>
              <div class="admin-modal-content" onclick="event.stopPropagation()">
                <div class="admin-modal-header">
                  <h3>Edit Department</h3>
                  <button class="admin-modal-close" data-modal-close>&times;</button>
                </div>
                <form data-edit-dept-form class="admin-form">
                  <label class="admin-field">
                    <span>Department name <b aria-hidden="true">*</b></span>
                    <input name="name" value="${esc(dept.name)}" required />
                  </label>
                  <label class="admin-field">
                    <span>Department code <b aria-hidden="true">*</b></span>
                    <input name="code" value="${esc(dept.code)}" required uppercase maxlength="20" style="text-transform:uppercase" />
                  </label>
                  <label class="admin-field" style="grid-column:1/-1;">
                    <span>Description</span>
                    <textarea name="description">${esc(dept.description || "")}</textarea>
                  </label>
                  <div class="form-actions">
                    <button type="button" class="admin-button secondary" data-modal-close>Cancel</button>
                    <button type="submit" class="admin-button primary">Update department</button>
                  </div>
                </form>
              </div>
            </div>
          `;
          modalContainer.querySelectorAll("[data-modal-close]").forEach((c) => c.addEventListener("click", () => { modalContainer.innerHTML = ""; }));
          modalContainer.querySelector("[data-edit-dept-form]").addEventListener("submit", async (e) => {
            e.preventDefault();
            const fd = new FormData(e.target);
            try {
              const res = await api.patch(`/departments/${dept._id}`, {
                name: fd.get("name").trim(),
                code: fd.get("code").trim().toUpperCase(),
                description: fd.get("description").trim(),
              });
              showToast("Department updated.");
              modalContainer.innerHTML = "";
              reload();
            } catch (err) {
              showToast(err.message || "Failed to update department", "error");
            }
          });
        } else if (action === "toggle-status") {
          const isActive = btn.dataset.active === "true";
          const newStatus = !isActive;
          if (confirm(`Are you sure you want to ${newStatus ? "activate" : "deactivate"} "${dept.name}"?`)) {
            try {
              await api.patch(`/departments/${dept._id}/status`, { isActive: newStatus });
              showToast(`Department ${newStatus ? "activated" : "deactivated"}.`);
              reload();
            } catch (err) {
              showToast(err.message || "Failed to change department status", "error");
            }
          }
        }
      });
    });
  };

  searchInput?.addEventListener("input", applyFilters);
  statusFilter?.addEventListener("change", applyFilters);
  bindTableActions();

  // Create form
  document.querySelector("[data-create-department]")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const form = e.target;
    const fd = new FormData(form);
    try {
      await api.post("/departments", {
        name: fd.get("name").trim(),
        code: fd.get("code").trim().toUpperCase(),
        description: fd.get("description").trim(),
      });
      showToast("Department created.");
      form.reset();
      reload();
    } catch (err) {
      showToast(err.message || "Failed to create department", "error");
    }
  });
};
