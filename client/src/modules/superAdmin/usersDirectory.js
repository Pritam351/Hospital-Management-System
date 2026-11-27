import { api } from "../../core/api/apiClient.js";
import { statusBadge } from "../../components/common/Table.js";
import { showToast } from "../../components/common/Toast.js";
import { roleLabel } from "../../config/rolesConfig.js";
import { esc, formatNumber } from "./charts.js";
import { openCreateHospitalAdminModal } from "./createAdminModal.js";

const ROLE_ORDER = [
  "HOSPITAL_ADMIN",
  "DOCTOR",
  "NURSE",
  "RECEPTIONIST",
  "LAB_TECHNICIAN",
  "PHARMACIST",
  "ACCOUNTANT",
  "PATIENT",
];

const resolveHospitalInfo = (hospField, hospitalsById) => {
  if (hospField && typeof hospField === "object" && hospField.name) {
    return { id: String(hospField._id), name: hospField.name, code: hospField.code || "" };
  }
  if (hospField) {
    const found = hospitalsById.get(String(hospField));
    if (found) {
      return { id: String(found._id), name: found.name, code: found.code || "" };
    }
    return { id: String(hospField), name: String(hospField), code: "" };
  }
  return null;
};

const renderUserRow = (u, hospitalsById) => {
  const hosp = resolveHospitalInfo(u.hospitalId, hospitalsById);
  const hospLabel = hosp
    ? `<a href="/app/hospitals/${esc(hosp.id)}" data-admin-link>${esc(hosp.name)}</a>${hosp.code ? ` <small style="color:var(--muted);">(${esc(hosp.code)})</small>` : ""}`
    : `<span style="color:var(--muted);">Platform</span>`;

  const actionBtn =
    u.role === "SUPER_ADMIN"
      ? `<span style="color:var(--muted);font-size:12px;">Protected</span>`
      : `<button type="button" class="admin-button ${u.isActive ? "danger" : "primary"} sa-btn-sm" data-user-toggle="${esc(u._id)}" data-next-active="${!u.isActive}">
          ${u.isActive ? "Deactivate" : "Activate"}
        </button>`;

  return `
    <tr>
      <td><strong>${esc(u.name)}</strong></td>
      <td>${esc(u.email)}</td>
      <td>${esc(u.phone || "—")}</td>
      <td><span class="status-badge neutral">${esc(roleLabel(u.role))}</span></td>
      <td>${hospLabel}</td>
      <td>${statusBadge(u.isActive ? "ACTIVE" : "INACTIVE")}</td>
      <td>${actionBtn}</td>
    </tr>
  `;
};

const renderGroupedUsers = (users, hospitalsById) => {
  const groups = new Map();
  for (const u of users) {
    const hosp = resolveHospitalInfo(u.hospitalId, hospitalsById);
    const key = hosp ? hosp.id : "platform";
    if (!groups.has(key)) {
      groups.set(key, {
        id: key,
        name: hosp?.name || "Platform Administration",
        code: hosp?.code || "SYSTEM",
        users: [],
      });
    }
    groups.get(key).users.push(u);
  }

  return Array.from(groups.values())
    .map(
      (g) => `
    <div class="sa-user-group">
      <div class="sa-user-group-head">
        <div>
          <strong>${esc(g.name)}</strong>
          ${g.code ? `<code>${esc(g.code)}</code>` : ""}
        </div>
        <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
          <span class="status-badge neutral">${g.users.length} user${g.users.length === 1 ? "" : "s"}</span>
          ${
            g.id !== "platform"
              ? `<button type="button" class="admin-button primary sa-btn-sm" data-users-create-admin="${esc(g.id)}" data-hosp-name="${esc(g.name)}" data-hosp-code="${esc(g.code)}">+ Create Hospital Admin</button>
                 <a href="/app/hospitals/${esc(g.id)}" data-admin-link class="admin-button secondary sa-btn-sm" style="display:inline-flex;align-items:center;text-decoration:none;">Hospital Details</a>`
              : ""
          }
        </div>
      </div>
      <div class="table-scroll">
        <table class="data-table">
          <thead>
            <tr>
              <th>Name</th>
              <th>Email</th>
              <th>Phone</th>
              <th>Category</th>
              <th>Hospital</th>
              <th>Status</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            ${g.users.map((u) => renderUserRow(u, hospitalsById)).join("")}
          </tbody>
        </table>
      </div>
    </div>
  `
    )
    .join("");
};

export const renderUsersDirectory = (data, hospitals = [], filters = {}) => {
  if (!data || !Array.isArray(data.users) || !data.roleCounts || typeof data.roleCounts !== "object") {
    throw new Error("Invalid response from users directory API (missing users or roleCounts).");
  }

  const users = data.users;
  const roleCounts = data.roleCounts;
  const pagination = data.pagination || { page: 1, pages: 1, total: users.length };
  const viewMode = filters.viewMode || "grouped";
  const hospitalsById = new Map(hospitals.map((h) => [String(h._id), h]));
  const selectedHospital =
    filters.hospitalId && filters.hospitalId !== "platform"
      ? hospitalsById.get(String(filters.hospitalId))
      : null;

  return `
    <section class="page-heading">
      <div>
        <h2>Users Directory</h2>
        <p>Hospital-scoped user directory with role categorization, status filters, and pagination.</p>
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
        ${
          selectedHospital
            ? `<button type="button" class="admin-button primary" data-users-create-admin="${esc(selectedHospital._id)}" data-hosp-name="${esc(selectedHospital.name)}" data-hosp-code="${esc(selectedHospital.code)}">+ Create Hospital Admin</button>`
            : ""
        }
        <button type="button" class="admin-button ${viewMode === "grouped" ? "primary" : "secondary"}" data-users-view="grouped">Grouped by Hospital</button>
        <button type="button" class="admin-button ${viewMode === "table" ? "primary" : "secondary"}" data-users-view="table">Flat Table</button>
      </div>
    </section>

    <section class="sa-role-pills">
      ${ROLE_ORDER.map(
        (role) => `
        <button type="button" class="sa-role-pill ${filters.role === role ? "active" : ""}" data-quick-role="${role}">
          <span>${esc(roleLabel(role))}</span>
          <strong>${formatNumber(roleCounts[role] || 0)}</strong>
        </button>`
      ).join("")}
    </section>

    <section class="data-panel">
      <form class="sa-toolbar" data-users-filter>
        <input type="search" name="search" value="${esc(filters.search || "")}" placeholder="Search name, email, or phone..." class="sa-search-input" />
        <select name="hospitalId" aria-label="Filter by hospital">
          <option value="">All Hospitals</option>
          <option value="platform" ${filters.hospitalId === "platform" ? "selected" : ""}>Platform (Super Admin)</option>
          ${hospitals
            .map(
              (h) =>
                `<option value="${esc(h._id)}" ${filters.hospitalId === String(h._id) ? "selected" : ""}>${esc(h.name)} (${esc(h.code)})</option>`
            )
            .join("")}
        </select>
        <select name="role" aria-label="Filter by role">
          <option value="">All Roles</option>
          ${ROLE_ORDER.map(
            (role) =>
              `<option value="${role}" ${filters.role === role ? "selected" : ""}>${esc(roleLabel(role))}</option>`
          ).join("")}
          <option value="SUPER_ADMIN" ${filters.role === "SUPER_ADMIN" ? "selected" : ""}>Super Admin</option>
        </select>
        <select name="isActive" aria-label="Filter by active status">
          <option value="">All Statuses</option>
          <option value="true" ${filters.isActive === "true" ? "selected" : ""}>Active</option>
          <option value="false" ${filters.isActive === "false" ? "selected" : ""}>Inactive</option>
        </select>
        <button type="submit" class="admin-button secondary">Apply</button>
      </form>

      ${
        users.length
          ? viewMode === "grouped"
            ? renderGroupedUsers(users, hospitalsById)
            : `<div class="table-scroll">
                <table class="data-table">
                  <thead>
                    <tr>
                      <th>Name</th>
                      <th>Email</th>
                      <th>Phone</th>
                      <th>Category</th>
                      <th>Hospital</th>
                      <th>Status</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${users.map((u) => renderUserRow(u, hospitalsById)).join("")}
                  </tbody>
                </table>
              </div>`
          : `<section class="admin-state"><h2>No matching users</h2><p>Adjust your hospital, role, or search filters.</p></section>`
      }

      <div class="sa-pagination">
        <span>Showing page ${pagination.page} of ${pagination.pages || 1} (${formatNumber(pagination.total)} users)</span>
        <div style="display:flex;gap:8px;">
          <button type="button" class="admin-button secondary sa-btn-sm" data-users-page="${pagination.page - 1}" ${pagination.page <= 1 ? "disabled" : ""}>Previous</button>
          <button type="button" class="admin-button secondary sa-btn-sm" data-users-page="${pagination.page + 1}" ${pagination.page >= (pagination.pages || 1) ? "disabled" : ""}>Next</button>
        </div>
      </div>
    </section>
  `;
};

export const bindUsersDirectory = (filters, onReload) => {
  const filterForm = document.querySelector("[data-users-filter]");
  const submitFilters = () => {
    if (!filterForm) return;
    const fd = new FormData(filterForm);
    onReload({
      ...filters,
      search: fd.get("search") || "",
      hospitalId: fd.get("hospitalId") || "",
      role: fd.get("role") || "",
      isActive: fd.get("isActive") || "",
      page: 1,
    });
  };

  filterForm?.addEventListener("submit", (event) => {
    event.preventDefault();
    submitFilters();
  });

  filterForm?.querySelectorAll("select").forEach((sel) => {
    sel.addEventListener("change", submitFilters);
  });

  document.querySelectorAll("[data-users-create-admin]").forEach((btn) => {
    btn.addEventListener("click", () => {
      openCreateHospitalAdminModal({
        hospitalId: btn.getAttribute("data-users-create-admin"),
        hospitalName: btn.getAttribute("data-hosp-name"),
        hospitalCode: btn.getAttribute("data-hosp-code"),
        onSuccess: () => onReload(filters),
      });
    });
  });

  document.querySelectorAll("[data-quick-role]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const clicked = btn.getAttribute("data-quick-role");
      onReload({ ...filters, role: filters.role === clicked ? "" : clicked, page: 1 });
    });
  });

  document.querySelectorAll("[data-users-view]").forEach((btn) => {
    btn.addEventListener("click", () => {
      onReload({ ...filters, viewMode: btn.getAttribute("data-users-view") });
    });
  });

  document.querySelectorAll("[data-users-page]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const page = Number(btn.getAttribute("data-users-page"));
      if (page >= 1) onReload({ ...filters, page });
    });
  });

  document.querySelectorAll("[data-user-toggle]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const id = btn.getAttribute("data-user-toggle");
      const isActive = btn.getAttribute("data-next-active") === "true";
      try {
        await api.patch(`/users/${id}/status`, { isActive });
        showToast(`User account ${isActive ? "activated" : "deactivated"}.`);
        onReload(filters);
      } catch (err) {
        showToast(err.message, "error");
      }
    });
  });
};

export const fetchUsersDirectory = async (filters = {}) => {
  const params = new URLSearchParams();
  if (filters.page) params.set("page", filters.page);
  if (filters.limit) params.set("limit", filters.limit);
  if (filters.hospitalId) params.set("hospitalId", filters.hospitalId);
  if (filters.role) params.set("role", filters.role);
  if (filters.isActive !== undefined && filters.isActive !== "") params.set("isActive", filters.isActive);
  if (filters.search) params.set("search", filters.search);
  return api.get(`/users?${params.toString()}`);
};
