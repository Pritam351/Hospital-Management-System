/**
 * Doctor Laboratory Orders Dashboard
 *
 * Shows all lab orders placed by the authenticated doctor across all encounters.
 * For RELEASED orders, provides a "View Report" action that opens a read-only
 * results modal inline — no navigation away from the page required.
 *
 * Uses the existing /laboratory/orders and /laboratory/orders/:id/results endpoints.
 * Vanilla JS, no React/TypeScript.
 */
import { api } from "../../core/api/apiClient.js";
import { showToast } from "../../components/common/Toast.js";
import { statusBadge } from "../../components/common/Table.js";

const esc = (val = "") =>
  String(val ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

const fmt = (d) => {
  if (!d) {
    return "—";
  }
  try {
    return new Date(d).toLocaleString("en-IN", { dateStyle: "short", timeStyle: "short" });
  } catch {
    return String(d);
  }
};

const PRIORITY_COLOR = {
  STAT: "#D14343",
  URGENT: "#D97706",
  ROUTINE: "var(--text-secondary)",
};

const STATUS_LABELS = {
  ORDERED: "Ordered",
  SAMPLE_COLLECTED: "Sample Collected",
  PROCESSING: "Processing",
  RESULT_ENTERED: "Result Entered",
  VERIFIED: "Verified",
  RELEASED: "Released",
  CANCELLED: "Cancelled",
  REJECTED: "Rejected",
};

// ─── Render ───────────────────────────────────────────────────────────────────

export const renderDoctorLabDashboard = (orders = []) => {
  const released = orders.filter((o) => o.status === "RELEASED").length;
  const pending = orders.filter((o) => ["ORDERED", "SAMPLE_COLLECTED", "PROCESSING"].includes(o.status)).length;
  const inProgress = orders.filter((o) => ["RESULT_ENTERED", "VERIFIED"].includes(o.status)).length;
  const cancelled = orders.filter((o) => ["CANCELLED", "REJECTED"].includes(o.status)).length;

  return `
    <section class="page-heading">
      <div>
        <h2>Laboratory Orders</h2>
        <p>Review laboratory investigations ordered for your patients. Released reports are available to view.</p>
      </div>
      <button class="admin-button secondary" data-doctor-lab-refresh title="Refresh orders">Refresh</button>
    </section>

    <section class="metric-grid">
      <article class="metric" style="border-left:3px solid var(--warning);">
        <span style="color:var(--warning);font-weight:600;">Pending / In Progress</span>
        <strong style="color:var(--warning);">${pending + inProgress}</strong>
      </article>
      <article class="metric" style="border-left:3px solid var(--success);">
        <span style="color:var(--success);font-weight:600;">Released Reports</span>
        <strong style="color:var(--success);">${released}</strong>
      </article>
      <article class="metric">
        <span>Total Orders</span>
        <strong>${orders.length}</strong>
      </article>
      <article class="metric">
        <span>Cancelled / Rejected</span>
        <strong>${cancelled}</strong>
      </article>
    </section>

    <section class="data-panel" style="margin-top:20px;">
      <div class="admin-toolbar" style="display:flex;flex-wrap:wrap;gap:12px;justify-content:space-between;align-items:center;margin-bottom:12px;">
        <div class="table-search" style="flex:1;min-width:260px;margin:0;">
          <input type="search" placeholder="Search by order number, patient MRN or name…" data-doctor-lab-search />
        </div>
        <div class="tab-group" style="display:inline-flex;gap:4px;background:var(--secondary-surface,#F0F4F6);padding:4px;border-radius:6px;" data-doctor-lab-tabs>
          <button type="button" class="tab-btn active" data-filter="ALL" style="padding:6px 12px;border:none;background:var(--surface,#fff);border-radius:4px;cursor:pointer;font-weight:500;font-size:13px;">All (${orders.length})</button>
          <button type="button" class="tab-btn" data-filter="RELEASED" style="padding:6px 12px;border:none;background:transparent;border-radius:4px;cursor:pointer;font-size:13px;">Released (${released})</button>
          <button type="button" class="tab-btn" data-filter="PENDING" style="padding:6px 12px;border:none;background:transparent;border-radius:4px;cursor:pointer;font-size:13px;">Pending</button>
          <button type="button" class="tab-btn" data-filter="CANCELLED" style="padding:6px 12px;border:none;background:transparent;border-radius:4px;cursor:pointer;font-size:13px;">Cancelled</button>
        </div>
      </div>
      <div data-doctor-lab-table>
        ${renderDoctorLabTable(orders)}
      </div>
    </section>

    <div data-doctor-lab-modal></div>
  `;
};

export const renderDoctorLabTable = (orders = []) => {
  if (!orders.length) {
    return `<section class="admin-state"><h2>No laboratory orders found</h2><p>No orders match the selected filter.</p></section>`;
  }

  return `
    <div class="table-scroll">
      <table class="data-table">
        <thead>
          <tr>
            <th>Order Number</th>
            <th>Patient</th>
            <th>Tests</th>
            <th>Priority</th>
            <th>Ordered</th>
            <th>Status</th>
            <th style="text-align:right;">Actions</th>
          </tr>
        </thead>
        <tbody>
          ${orders
            .map((o) => {
              const patient = o.patientId || {};
              const pName = `${patient.firstName || ""} ${patient.lastName || ""}`.trim() || "Patient";
              const tests = (o.tests || []).map((t) => esc(t.name)).join(", ") || "—";
              const statusLabel = STATUS_LABELS[o.status] || o.status;

              let actions = "";
              if (o.status === "RELEASED") {
                actions = `<button type="button" class="admin-action-btn" style="background:var(--primary);color:#fff;border-color:var(--primary);" data-view-report="${o._id}">View Report</button>`;
              } else if (["CANCELLED", "REJECTED"].includes(o.status)) {
                actions = `<span style="color:var(--muted);font-size:12px;">${esc(statusLabel)}</span>`;
              } else {
                actions = `<span style="color:var(--warning);font-size:12px;">⏳ ${esc(statusLabel)}</span>`;
              }

              return `
                <tr>
                  <td><code style="font-size:12px;">${esc(o.orderNumber || "—")}</code></td>
                  <td>
                    <div style="font-weight:600;">${esc(pName)}</div>
                    <small style="color:var(--muted);">${esc(patient.mrn || "—")}</small>
                  </td>
                  <td><small>${esc(tests)}</small></td>
                  <td><span style="font-weight:700;font-size:12px;color:${PRIORITY_COLOR[o.priority] || "var(--text-secondary)"};">${esc(o.priority || "—")}</span></td>
                  <td><small>${fmt(o.orderedAt || o.createdAt)}</small></td>
                  <td>${statusBadge(o.status)}</td>
                  <td style="text-align:right;">${actions}</td>
                </tr>
              `;
            })
            .join("")}
        </tbody>
      </table>
    </div>
  `;
};

// ─── View Report Modal ────────────────────────────────────────────────────────

const openDoctorReportModal = async (container, order) => {
  if (!container) {
    return;
  }

  let results = [];
  try {
    const res = await api.get(`/laboratory/orders/${order._id}/results`);
    results = res.results || [];
  } catch (err) {
    showToast(err.message, "error");
    return;
  }

  const patient = order.patientId || {};
  const pName = `${patient.firstName || ""} ${patient.lastName || ""}`.trim() || "Patient";
  const doctor = order.doctorId || {};
  const doctorName = doctor.userId?.name || doctor.name || "Attending Physician";
  const specialty = doctor.specialisation || "";

  document.body.classList.add("modal-open");

  container.innerHTML = `
    <div class="modal-backdrop" data-modal-backdrop>
      <div class="modal-card lab-modal-card">
        <div class="lab-modal-header">
          <div>
            <span style="font-size:11px;font-weight:700;letter-spacing:0.05em;color:var(--primary);text-transform:uppercase;">Laboratory Report</span>
            <h3 style="margin:2px 0 0;font-size:16px;">${esc(order.orderNumber)}</h3>
          </div>
          <button type="button" class="admin-button secondary" data-modal-close style="padding:4px 10px;font-size:13px;">✕ Close</button>
        </div>
        <div class="lab-modal-body">
          <div style="background:var(--secondary-surface,#F0F4F6);border:1px solid var(--border);border-radius:6px;padding:12px 16px;margin-bottom:16px;display:flex;flex-wrap:wrap;gap:12px;justify-content:space-between;font-size:13px;">
            <div>
              <strong>Patient:</strong> ${esc(pName)} &nbsp;|&nbsp;
              <strong>MRN:</strong> <code>${esc(patient.mrn || "—")}</code>
            </div>
            <div>
              <strong>Ordered by:</strong> Dr. ${esc(doctorName)}${specialty ? ` (${esc(specialty)})` : ""}
            </div>
            <div>
              <strong>Ordered:</strong> ${fmt(order.orderedAt || order.createdAt)} &nbsp;|&nbsp;
              <strong>Priority:</strong> <span style="font-weight:700;color:${PRIORITY_COLOR[order.priority] || "var(--text-secondary)"};">${esc(order.priority || "ROUTINE")}</span>
            </div>
            <div><strong>Status:</strong> ${statusBadge(order.status)}</div>
          </div>

          ${
            results.length
              ? `
            <div class="lab-modal-table-wrap">
              <table class="data-table">
                <thead>
                  <tr>
                    <th>Test</th>
                    <th>Result</th>
                    <th>Units</th>
                    <th>Reference Range</th>
                    <th>Flag</th>
                    <th>Entered By</th>
                    <th>Verified By</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  ${results
                    .map((r) => {
                      const testName =
                        (order.tests || []).find((t) => String(t.testId) === String(r.testId))?.name || "—";
                      const flagColor =
                        r.abnormalFlag === "CRITICAL"
                          ? "#D14343"
                          : r.abnormalFlag === "HIGH" || r.abnormalFlag === "LOW"
                            ? "#D97706"
                            : "var(--success)";
                      return `
                        <tr>
                          <td class="lab-col-wrap"><strong>${esc(testName)}</strong></td>
                          <td><strong>${esc(r.value)}</strong></td>
                          <td>${esc(r.units || "—")}</td>
                          <td class="lab-col-wrap"><small>${esc(r.referenceRange || "—")}</small></td>
                          <td><span style="font-weight:700;font-size:12px;color:${flagColor};">${esc(r.abnormalFlag || "Normal")}</span></td>
                          <td><small>${esc(r.enteredBy?.name || "—")}</small></td>
                          <td><small>${esc(r.verifiedBy?.name || "—")}</small></td>
                          <td>${statusBadge(r.status)}</td>
                        </tr>
                      `;
                    })
                    .join("")}
                </tbody>
              </table>
            </div>`
              : `<p style="color:var(--muted);font-size:13px;margin:0;">No results are available for this order yet.</p>`
          }

          ${
            order.clinicalNotes
              ? `<div style="margin-top:14px;padding:10px 14px;background:var(--secondary-surface,#F0F4F6);border-radius:6px;font-size:13px;">
              <strong>Clinical Notes:</strong> ${esc(order.clinicalNotes)}
            </div>`
              : ""
          }
        </div>
        <div class="lab-modal-footer">
          <button type="button" class="admin-button secondary" data-modal-close>Close</button>
        </div>
      </div>
    </div>
  `;

  const close = () => {
    document.body.classList.remove("modal-open");
    container.innerHTML = "";
  };
  container.querySelectorAll("[data-modal-close]").forEach((b) => b.addEventListener("click", close));
  container.querySelector("[data-modal-backdrop]")?.addEventListener("click", (e) => {
    if (e.target === e.currentTarget) {
      close();
    }
  });
};

// ─── Bind ─────────────────────────────────────────────────────────────────────

export const bindDoctorLabDashboard = (orders = [], onRefresh = () => {}) => {
  const tableWrapper = document.querySelector("[data-doctor-lab-table]");
  const modalContainer = document.querySelector("[data-doctor-lab-modal]");
  const searchInput = document.querySelector("[data-doctor-lab-search]");

  let currentFilter = "ALL";
  let currentSearch = "";

  const PENDING_STATUSES = ["ORDERED", "SAMPLE_COLLECTED", "PROCESSING", "RESULT_ENTERED", "VERIFIED"];
  const CANCELLED_STATUSES = ["CANCELLED", "REJECTED"];

  const applyFilters = () => {
    let filtered = [...orders];

    if (currentFilter === "RELEASED") {
      filtered = filtered.filter((o) => o.status === "RELEASED");
    } else if (currentFilter === "PENDING") {
      filtered = filtered.filter((o) => PENDING_STATUSES.includes(o.status));
    } else if (currentFilter === "CANCELLED") {
      filtered = filtered.filter((o) => CANCELLED_STATUSES.includes(o.status));
    }

    if (currentSearch) {
      const q = currentSearch.toLowerCase();
      filtered = filtered.filter((o) => {
        const p = o.patientId || {};
        const pName = `${p.firstName || ""} ${p.lastName || ""}`.toLowerCase();
        const mrn = (p.mrn || "").toLowerCase();
        const orderNum = (o.orderNumber || "").toLowerCase();
        return pName.includes(q) || mrn.includes(q) || orderNum.includes(q);
      });
    }

    if (tableWrapper) {
      tableWrapper.innerHTML = renderDoctorLabTable(filtered);
      bindTableActions();
    }
  };

  const bindTableActions = () => {
    document.querySelectorAll("[data-view-report]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const orderId = btn.getAttribute("data-view-report");
        const order = orders.find((o) => o._id === orderId);
        if (!order) {
          return;
        }
        btn.disabled = true;
        btn.textContent = "Loading…";
        try {
          await openDoctorReportModal(modalContainer, order);
        } finally {
          btn.disabled = false;
          btn.textContent = "View Report";
        }
      });
    });
  };

  // Search
  searchInput?.addEventListener("input", (e) => {
    currentSearch = e.target.value.trim();
    applyFilters();
  });

  // Status tabs
  document.querySelectorAll("[data-doctor-lab-tabs] .tab-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll("[data-doctor-lab-tabs] .tab-btn").forEach((b) => {
        b.classList.remove("active");
        b.style.background = "transparent";
      });
      btn.classList.add("active");
      btn.style.background = "var(--surface, #fff)";
      currentFilter = btn.getAttribute("data-filter") || "ALL";
      applyFilters();
    });
  });

  // Refresh
  document.querySelector("[data-doctor-lab-refresh]")?.addEventListener("click", onRefresh);

  bindTableActions();
};
