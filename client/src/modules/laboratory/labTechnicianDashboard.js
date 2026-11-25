/**
 * Laboratory Technician Dashboard
 *
 * Provides the full lab technician workflow:
 *   1. View pending / in-progress orders by status
 *   2. Mark sample collected (drives status to SAMPLE_COLLECTED)
 *   3. Update order status (PROCESSING)
 *   4. Enter test results (save draft)
 *   5. Verify individual results
 *   6. Release results (makes visible to patient and doctor)
 *
 * Uses the existing /laboratory/* API endpoints.
 * Vanilla JS, no React/TypeScript.
 */
import { api } from "../../core/api/apiClient.js";
import { showToast } from "../../components/common/Toast.js";
import { statusBadge } from "../../components/common/Table.js";

const esc = (val = "") =>
  String(val ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

const fmt = (d) => {
  if (!d) return "—";
  try { return new Date(d).toLocaleString("en-IN", { dateStyle: "short", timeStyle: "short" }); }
  catch { return String(d); }
};

// Status label map for display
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

const PRIORITY_COLOR = {
  STAT: "#D14343",
  URGENT: "#D97706",
  ROUTINE: "var(--text-secondary)",
};

// ─── Render ───────────────────────────────────────────────────────────────────

export const renderLabTechnicianDashboard = (orders = []) => {
  const pending = orders.filter((o) => o.status === "ORDERED").length;
  const collected = orders.filter((o) => o.status === "SAMPLE_COLLECTED").length;
  const processing = orders.filter((o) => o.status === "PROCESSING").length;
  const entered = orders.filter((o) => o.status === "RESULT_ENTERED").length;

  return `
    <section class="page-heading">
      <div>
        <h2>Laboratory Technician Workspace</h2>
        <p>Manage sample collection, result entry, verification, and report release.</p>
      </div>
      <button class="admin-button secondary" data-lab-refresh-btn title="Refresh orders">Refresh</button>
    </section>

    <section class="metric-grid">
      <article class="metric" style="border-left:3px solid var(--warning);">
        <span style="color:var(--warning);font-weight:600;">Awaiting Sample</span>
        <strong style="color:var(--warning);">${pending}</strong>
      </article>
      <article class="metric">
        <span>Sample Collected</span>
        <strong>${collected}</strong>
      </article>
      <article class="metric">
        <span>Processing</span>
        <strong>${processing}</strong>
      </article>
      <article class="metric" style="border-left:3px solid var(--info,#2878B5);">
        <span style="color:var(--info,#2878B5);font-weight:600;">Awaiting Verification</span>
        <strong style="color:var(--info,#2878B5);">${entered}</strong>
      </article>
    </section>

    <section class="data-panel" style="margin-top:20px;">
      <div class="admin-toolbar" style="display:flex;flex-wrap:wrap;gap:12px;justify-content:space-between;align-items:center;margin-bottom:12px;">
        <div class="table-search" style="flex:1;min-width:260px;margin:0;">
          <input type="search" placeholder="Search by order number, patient MRN or name…" data-lab-search />
        </div>
        <div class="tab-group" style="display:inline-flex;gap:4px;background:var(--secondary-surface,#F0F4F6);padding:4px;border-radius:6px;" data-lab-status-tabs>
          <button type="button" class="tab-btn active" data-filter="ALL" style="padding:6px 12px;border:none;background:var(--surface,#fff);border-radius:4px;cursor:pointer;font-weight:500;font-size:13px;">All (${orders.length})</button>
          <button type="button" class="tab-btn" data-filter="ORDERED" style="padding:6px 12px;border:none;background:transparent;border-radius:4px;cursor:pointer;font-size:13px;">Pending (${pending})</button>
          <button type="button" class="tab-btn" data-filter="SAMPLE_COLLECTED" style="padding:6px 12px;border:none;background:transparent;border-radius:4px;cursor:pointer;font-size:13px;">Collected</button>
          <button type="button" class="tab-btn" data-filter="PROCESSING" style="padding:6px 12px;border:none;background:transparent;border-radius:4px;cursor:pointer;font-size:13px;">Processing</button>
          <button type="button" class="tab-btn" data-filter="RESULT_ENTERED" style="padding:6px 12px;border:none;background:transparent;border-radius:4px;cursor:pointer;font-size:13px;">Verify</button>
        </div>
      </div>
      <div data-lab-table-wrapper>
        ${renderLabOrdersTable(orders)}
      </div>
    </section>

    <div data-lab-modal-container></div>
  `;
};

export const renderLabOrdersTable = (orders = []) => {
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
            <th>Tests Ordered</th>
            <th>Priority</th>
            <th>Ordered At</th>
            <th>Status</th>
            <th style="text-align:right;">Actions</th>
          </tr>
        </thead>
        <tbody>
          ${orders.map((o) => {
            const patient = o.patientId || {};
            const pName = `${patient.firstName || ""} ${patient.lastName || ""}`.trim() || "Patient";
            const tests = (o.tests || []).map((t) => esc(t.name)).join(", ") || "—";

            const actions = _buildActionButtons(o);

            return `
              <tr data-order-row="${o._id}">
                <td><code>${esc(o.orderNumber || "—")}</code></td>
                <td>
                  <div style="font-weight:600;">${esc(pName)}</div>
                  <small style="color:var(--muted);">${esc(patient.mrn || "—")}</small>
                </td>
                <td><small>${tests}</small></td>
                <td>
                  <span style="font-weight:700;font-size:12px;color:${PRIORITY_COLOR[o.priority] || "var(--text-secondary)"};">
                    ${esc(o.priority || "—")}
                  </span>
                </td>
                <td><small>${fmt(o.orderedAt || o.createdAt)}</small></td>
                <td>${statusBadge(o.status)}</td>
                <td style="text-align:right;">
                  <div style="display:inline-flex;gap:6px;justify-content:flex-end;flex-wrap:wrap;">
                    ${actions}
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

const _buildActionButtons = (o) => {
  const id = o._id;
  const btns = [];

  if (o.status === "ORDERED") {
    btns.push(`<button type="button" class="admin-action-btn" style="background:var(--primary);color:#fff;border-color:var(--primary);" data-action="collect-sample" data-id="${id}">Collect Sample</button>`);
  }
  if (o.status === "SAMPLE_COLLECTED") {
    btns.push(`<button type="button" class="admin-action-btn" data-action="start-processing" data-id="${id}">Start Processing</button>`);
  }
  if (o.status === "PROCESSING" || o.status === "SAMPLE_COLLECTED" || o.status === "RESULT_ENTERED") {
    btns.push(`<button type="button" class="admin-action-btn" data-action="enter-results" data-id="${id}">Enter Results</button>`);
  }
  if (o.status === "RESULT_ENTERED") {
    btns.push(`<button type="button" class="admin-action-btn" style="background:#25835A;color:#fff;border-color:#25835A;" data-action="verify-results" data-id="${id}">Verify & Release</button>`);
  }
  if (["VERIFIED", "RELEASED"].includes(o.status)) {
    btns.push(`<button type="button" class="admin-action-btn" data-action="view-results" data-id="${id}">View Report</button>`);
  }

  return btns.join("");
};

// ─── Bind ─────────────────────────────────────────────────────────────────────

export const bindLabTechnicianDashboard = (orders = [], onRefresh = () => {}) => {
  const tableWrapper = document.querySelector("[data-lab-table-wrapper]");
  const modalContainer = document.querySelector("[data-lab-modal-container]");
  const searchInput = document.querySelector("[data-lab-search]");

  let currentFilter = "ALL";
  let currentSearch = "";

  const applyFilters = () => {
    let filtered = [...orders];
    if (currentFilter !== "ALL") {
      filtered = filtered.filter((o) => o.status === currentFilter);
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
      tableWrapper.innerHTML = renderLabOrdersTable(filtered);
      bindTableActions();
    }
  };

  const bindTableActions = () => {
    // Collect Sample
    document.querySelectorAll('[data-action="collect-sample"]').forEach((btn) => {
      btn.addEventListener("click", async () => {
        const orderId = btn.getAttribute("data-id");
        const order = orders.find((o) => o._id === orderId);
        if (!order) return;
        openCollectSampleModal(modalContainer, order, onRefresh);
      });
    });

    // Start Processing
    document.querySelectorAll('[data-action="start-processing"]').forEach((btn) => {
      btn.addEventListener("click", async () => {
        const orderId = btn.getAttribute("data-id");
        btn.disabled = true;
        btn.textContent = "Starting…";
        try {
          await api.patch(`/laboratory/orders/${orderId}/status`, { status: "PROCESSING" });
          showToast("Order moved to processing", "success");
          onRefresh();
        } catch (err) {
          showToast(err.message, "error");
          btn.disabled = false;
          btn.textContent = "Start Processing";
        }
      });
    });

    // Enter Results
    document.querySelectorAll('[data-action="enter-results"]').forEach((btn) => {
      btn.addEventListener("click", async () => {
        const orderId = btn.getAttribute("data-id");
        const order = orders.find((o) => o._id === orderId);
        if (!order) return;
        openResultEntryModal(modalContainer, order, onRefresh);
      });
    });

    // Verify & Release
    document.querySelectorAll('[data-action="verify-results"]').forEach((btn) => {
      btn.addEventListener("click", async () => {
        const orderId = btn.getAttribute("data-id");
        const order = orders.find((o) => o._id === orderId);
        if (!order) return;
        openVerifyModal(modalContainer, order, onRefresh);
      });
    });

    // View Results
    document.querySelectorAll('[data-action="view-results"]').forEach((btn) => {
      btn.addEventListener("click", async () => {
        const orderId = btn.getAttribute("data-id");
        const order = orders.find((o) => o._id === orderId);
        if (!order) return;
        openViewResultsModal(modalContainer, order);
      });
    });
  };

  // Search
  searchInput?.addEventListener("input", (e) => {
    currentSearch = e.target.value.trim();
    applyFilters();
  });

  // Status tabs
  document.querySelectorAll("[data-lab-status-tabs] .tab-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll("[data-lab-status-tabs] .tab-btn").forEach((b) => {
        b.classList.remove("active");
        b.style.background = "transparent";
      });
      btn.classList.add("active");
      btn.style.background = "var(--surface, #fff)";
      currentFilter = btn.getAttribute("data-filter") || "ALL";
      applyFilters();
    });
  });

  // Refresh button
  document.querySelector("[data-lab-refresh-btn]")?.addEventListener("click", onRefresh);

  bindTableActions();
};

// ─── Collect Sample Modal ─────────────────────────────────────────────────────

const openCollectSampleModal = (container, order, onRefresh) => {
  if (!container) return;
  const patient = order.patientId || {};
  const pName = `${patient.firstName || ""} ${patient.lastName || ""}`.trim() || "Patient";
  const sampleTypes = [...new Set((order.tests || []).map((t) => t.sampleType).filter(Boolean))];
  const defaultSample = sampleTypes[0] || "";

  container.innerHTML = `
    <div class="modal-backdrop" data-modal-backdrop>
      <div class="modal-card" style="max-width:520px;width:95vw;">
        <div style="padding:16px 20px;border-bottom:1px solid var(--border);display:flex;justify-content:space-between;align-items:center;background:var(--secondary-surface,#F0F4F6);">
          <div>
            <span style="font-size:11px;font-weight:700;letter-spacing:0.05em;color:var(--primary);text-transform:uppercase;">Sample Collection</span>
            <h3 style="margin:2px 0 0;font-size:16px;">${esc(order.orderNumber)}</h3>
          </div>
          <button type="button" class="admin-button secondary" data-modal-close style="padding:4px 10px;font-size:13px;">✕ Close</button>
        </div>
        <div style="padding:20px;">
          <p style="margin:0 0 14px;color:var(--muted);font-size:13px;">Patient: <strong>${esc(pName)}</strong> &nbsp;|&nbsp; MRN: <code>${esc(patient.mrn || "—")}</code></p>
          <p style="margin:0 0 14px;color:var(--muted);font-size:13px;">Required sample types: <strong>${sampleTypes.join(", ") || "—"}</strong></p>
          <form data-collect-form class="admin-form" style="display:flex;flex-direction:column;gap:14px;">
            <label class="admin-field">
              <span>Sample Identifier (barcode / tube ID) *</span>
              <input type="text" name="sampleIdentifier" required placeholder="e.g. TUBE-2026-001" autocomplete="off" />
            </label>
            <label class="admin-field">
              <span>Sample Type *</span>
              <input type="text" name="sampleType" required value="${esc(defaultSample)}" placeholder="e.g. Whole Blood (EDTA)" />
            </label>
            <div style="display:flex;justify-content:flex-end;gap:10px;margin-top:6px;">
              <button type="submit" class="admin-button primary">✓ Confirm Sample Collected</button>
            </div>
          </form>
        </div>
      </div>
    </div>
  `;

  const close = () => { container.innerHTML = ""; };
  container.querySelector("[data-modal-close]")?.addEventListener("click", close);
  container.querySelector("[data-modal-backdrop]")?.addEventListener("click", (e) => { if (e.target === e.currentTarget) close(); });

  container.querySelector("[data-collect-form]")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const btn = e.currentTarget.querySelector("button[type=submit]");
    if (btn) { btn.disabled = true; btn.textContent = "Collecting…"; }
    try {
      await api.post(`/laboratory/orders/${order._id}/samples`, {
        sampleIdentifier: form.get("sampleIdentifier"),
        sampleType: form.get("sampleType"),
      });
      showToast("Sample collected successfully", "success");
      close();
      onRefresh();
    } catch (err) {
      showToast(err.message, "error");
      if (btn) { btn.disabled = false; btn.textContent = "✓ Confirm Sample Collected"; }
    }
  });
};

// ─── Result Entry Modal ───────────────────────────────────────────────────────

const openResultEntryModal = async (container, order, onRefresh) => {
  if (!container) return;
  const patient = order.patientId || {};
  const pName = `${patient.firstName || ""} ${patient.lastName || ""}`.trim() || "Patient";

  // Load existing results for this order
  let existingResults = [];
  try {
    const res = await api.get(`/laboratory/orders/${order._id}/results`);
    existingResults = res.results || [];
  } catch { /* ignore */ }

  const resultMap = new Map(existingResults.map((r) => [String(r.testId), r]));

  container.innerHTML = `
    <div class="modal-backdrop" data-modal-backdrop>
      <div class="modal-card" style="max-width:760px;width:95vw;max-height:92vh;overflow-y:auto;">
        <div style="padding:16px 20px;border-bottom:1px solid var(--border);display:flex;justify-content:space-between;align-items:center;background:var(--secondary-surface,#F0F4F6);">
          <div>
            <span style="font-size:11px;font-weight:700;letter-spacing:0.05em;color:var(--primary);text-transform:uppercase;">Result Entry</span>
            <h3 style="margin:2px 0 0;font-size:16px;">${esc(order.orderNumber)}</h3>
          </div>
          <button type="button" class="admin-button secondary" data-modal-close style="padding:4px 10px;font-size:13px;">✕ Close</button>
        </div>
        <div style="padding:20px;">
          <p style="margin:0 0 16px;color:var(--muted);font-size:13px;">Patient: <strong>${esc(pName)}</strong> &nbsp;|&nbsp; MRN: <code>${esc(patient.mrn || "—")}</code></p>

          <div style="display:flex;flex-direction:column;gap:16px;" data-result-entries>
            ${(order.tests || []).map((t) => {
              const existing = resultMap.get(String(t.testId || t._id));
              const isVerified = existing?.status === "VERIFIED" || existing?.status === "RELEASED";
              return `
                <div style="border:1px solid var(--border);border-radius:8px;padding:14px;" data-test-entry="${t.testId || t._id}">
                  <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
                    <div>
                      <strong style="font-size:14px;">${esc(t.name)}</strong>
                      <small style="color:var(--muted);margin-left:8px;">${esc(t.code || "")}</small>
                      <small style="color:var(--muted);margin-left:8px;">Sample: ${esc(t.sampleType || "")}</small>
                    </div>
                    ${existing ? statusBadge(existing.status) : '<span style="font-size:12px;color:var(--muted);">Not entered</span>'}
                  </div>
                  ${t.referenceRange ? `<p style="margin:0 0 10px;font-size:12px;color:var(--muted);">Reference range: ${esc(t.referenceRange || "")}</p>` : ""}
                  ${isVerified ? `
                    <div style="background:#EAF5EF;border:1px solid #25835A;border-radius:6px;padding:10px;font-size:13px;color:#25835A;">
                      ✓ Result verified — value: <strong>${esc(existing.value)}</strong> ${esc(existing.units || "")}
                      ${existing.abnormalFlag ? `&nbsp;| Flag: <strong>${esc(existing.abnormalFlag)}</strong>` : ""}
                    </div>
                  ` : `
                    <div style="display:grid;grid-template-columns:2fr 1fr 1fr 1fr;gap:8px;align-items:end;">
                      <label class="admin-field" style="margin:0;">
                        <span>Result Value *</span>
                        <input type="text" name="value" data-result-value required value="${esc(existing?.value || "")}" placeholder="e.g. 5.2 or Negative" />
                      </label>
                      <label class="admin-field" style="margin:0;">
                        <span>Units</span>
                        <input type="text" name="units" value="${esc(existing?.units || "")}" placeholder="e.g. g/dL" />
                      </label>
                      <label class="admin-field" style="margin:0;">
                        <span>Reference Range</span>
                        <input type="text" name="referenceRange" value="${esc(existing?.referenceRange || t.referenceRange || "")}" placeholder="e.g. 12-17 g/dL" />
                      </label>
                      <label class="admin-field" style="margin:0;">
                        <span>Abnormal Flag</span>
                        <select name="abnormalFlag">
                          <option value="" ${!existing?.abnormalFlag ? "selected" : ""}>Normal</option>
                          <option value="LOW" ${existing?.abnormalFlag === "LOW" ? "selected" : ""}>Low</option>
                          <option value="HIGH" ${existing?.abnormalFlag === "HIGH" ? "selected" : ""}>High</option>
                          <option value="CRITICAL" ${existing?.abnormalFlag === "CRITICAL" ? "selected" : ""}>Critical</option>
                        </select>
                      </label>
                    </div>
                    <label class="admin-field" style="margin:8px 0 0;">
                      <span>Technician Notes</span>
                      <input type="text" name="technicianNotes" value="${esc(existing?.technicianNotes || "")}" placeholder="Optional observations…" />
                    </label>
                    <div style="display:flex;justify-content:flex-end;margin-top:8px;">
                      <button type="button" class="admin-action-btn" data-save-result="${t.testId || t._id}" style="background:var(--primary);color:#fff;border-color:var(--primary);">
                        ${existing ? "Update Result" : "Save Result"}
                      </button>
                    </div>
                  `}
                </div>
              `;
            }).join("")}
          </div>

          <div style="display:flex;justify-content:flex-end;margin-top:20px;">
            <button type="button" class="admin-button secondary" data-modal-close>Done</button>
          </div>
        </div>
      </div>
    </div>
  `;

  const close = () => { container.innerHTML = ""; onRefresh(); };
  container.querySelectorAll("[data-modal-close]").forEach((b) => b.addEventListener("click", close));
  container.querySelector("[data-modal-backdrop]")?.addEventListener("click", (e) => { if (e.target === e.currentTarget) close(); });

  // Save individual test results
  container.querySelectorAll("[data-save-result]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const testId = btn.getAttribute("data-save-result");
      const entryEl = container.querySelector(`[data-test-entry="${testId}"]`);
      if (!entryEl) return;

      const value = entryEl.querySelector('[name="value"]')?.value?.trim();
      if (!value) { showToast("Result value is required", "warning"); return; }

      const payload = {
        testId,
        value,
        units: entryEl.querySelector('[name="units"]')?.value?.trim() || "",
        referenceRange: entryEl.querySelector('[name="referenceRange"]')?.value?.trim() || "",
        abnormalFlag: entryEl.querySelector('[name="abnormalFlag"]')?.value || "",
        technicianNotes: entryEl.querySelector('[name="technicianNotes"]')?.value?.trim() || "",
      };

      btn.disabled = true;
      btn.textContent = "Saving…";
      try {
        await api.post(`/laboratory/orders/${order._id}/results`, payload);
        showToast(`Result saved for ${(order.tests || []).find((t) => String(t.testId) === String(testId))?.name || "test"}`, "success");
        btn.textContent = "Saved ✓";
        btn.style.background = "#25835A";
      } catch (err) {
        showToast(err.message, "error");
        btn.disabled = false;
        btn.textContent = "Save Result";
      }
    });
  });
};

// ─── Verify & Release Modal ───────────────────────────────────────────────────

const openVerifyModal = async (container, order, onRefresh) => {
  if (!container) return;

  let results = [];
  try {
    const res = await api.get(`/laboratory/orders/${order._id}/results`);
    results = res.results || [];
  } catch (err) {
    showToast(err.message, "error");
    return;
  }

  if (!results.length) {
    showToast("No results entered yet — enter results before verifying", "warning");
    return;
  }

  const patient = order.patientId || {};
  const pName = `${patient.firstName || ""} ${patient.lastName || ""}`.trim() || "Patient";

  container.innerHTML = `
    <div class="modal-backdrop" data-modal-backdrop>
      <div class="modal-card" style="max-width:680px;width:95vw;max-height:92vh;overflow-y:auto;">
        <div style="padding:16px 20px;border-bottom:1px solid var(--border);display:flex;justify-content:space-between;align-items:center;background:var(--secondary-surface,#F0F4F6);">
          <div>
            <span style="font-size:11px;font-weight:700;letter-spacing:0.05em;color:var(--primary);text-transform:uppercase;">Verify & Release Results</span>
            <h3 style="margin:2px 0 0;font-size:16px;">${esc(order.orderNumber)}</h3>
          </div>
          <button type="button" class="admin-button secondary" data-modal-close style="padding:4px 10px;font-size:13px;">✕ Close</button>
        </div>
        <div style="padding:20px;">
          <p style="margin:0 0 16px;color:var(--muted);font-size:13px;">Patient: <strong>${esc(pName)}</strong> &nbsp;|&nbsp; MRN: <code>${esc(patient.mrn || "—")}</code></p>

          <div style="border:1px solid var(--border);border-radius:6px;overflow:hidden;margin-bottom:16px;">
            <table class="data-table" style="margin:0;">
              <thead>
                <tr>
                  <th>Test</th>
                  <th>Result</th>
                  <th>Units</th>
                  <th>Reference Range</th>
                  <th>Flag</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                ${results.map((r) => {
                  const testName = (order.tests || []).find((t) => String(t.testId) === String(r.testId))?.name || "—";
                  const canVerify = r.status === "ENTERED";
                  const canRelease = r.status === "VERIFIED";
                  return `
                    <tr>
                      <td><strong>${esc(testName)}</strong></td>
                      <td><strong>${esc(r.value)}</strong></td>
                      <td>${esc(r.units || "—")}</td>
                      <td><small>${esc(r.referenceRange || "—")}</small></td>
                      <td>${r.abnormalFlag ? `<span style="color:${r.abnormalFlag === "CRITICAL" ? "#D14343" : r.abnormalFlag === "HIGH" ? "#D97706" : "#2878B5"};font-weight:700;">${esc(r.abnormalFlag)}</span>` : '<span style="color:var(--success);">Normal</span>'}</td>
                      <td>${statusBadge(r.status)}</td>
                      <td>
                        ${canVerify ? `<button type="button" class="admin-action-btn" data-verify-result="${r._id}" style="background:#2878B5;color:#fff;border-color:#2878B5;font-size:12px;">Verify</button>` : ""}
                        ${canRelease ? `<button type="button" class="admin-action-btn" data-release-result="${r._id}" style="background:#25835A;color:#fff;border-color:#25835A;font-size:12px;">Release</button>` : ""}
                        ${r.status === "RELEASED" ? '<span style="color:#25835A;font-size:12px;">✓ Released</span>' : ""}
                      </td>
                    </tr>
                  `;
                }).join("")}
              </tbody>
            </table>
          </div>

          <p style="font-size:12px;color:var(--muted);">
            Verify confirms the result is accurate. Release makes the result visible to the patient and doctor.
            Verified results cannot be overwritten — use the amendment workflow for corrections.
          </p>

          <div style="display:flex;justify-content:flex-end;margin-top:12px;">
            <button type="button" class="admin-button secondary" data-modal-close>Close</button>
          </div>
        </div>
      </div>
    </div>
  `;

  const close = () => { container.innerHTML = ""; onRefresh(); };
  container.querySelectorAll("[data-modal-close]").forEach((b) => b.addEventListener("click", close));
  container.querySelector("[data-modal-backdrop]")?.addEventListener("click", (e) => { if (e.target === e.currentTarget) close(); });

  container.querySelectorAll("[data-verify-result]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const resultId = btn.getAttribute("data-verify-result");
      btn.disabled = true; btn.textContent = "Verifying…";
      try {
        await api.patch(`/laboratory/results/${resultId}/verify`, {});
        showToast("Result verified", "success");
        openVerifyModal(container, order, onRefresh);
      } catch (err) {
        showToast(err.message, "error");
        btn.disabled = false; btn.textContent = "Verify";
      }
    });
  });

  container.querySelectorAll("[data-release-result]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const resultId = btn.getAttribute("data-release-result");
      btn.disabled = true; btn.textContent = "Releasing…";
      try {
        await api.patch(`/laboratory/results/${resultId}/release`, {});
        showToast("Result released to patient", "success");
        openVerifyModal(container, order, onRefresh);
      } catch (err) {
        showToast(err.message, "error");
        btn.disabled = false; btn.textContent = "Release";
      }
    });
  });
};

// ─── View Results Modal ───────────────────────────────────────────────────────

const openViewResultsModal = async (container, order) => {
  if (!container) return;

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

  container.innerHTML = `
    <div class="modal-backdrop" data-modal-backdrop>
      <div class="modal-card" style="max-width:720px;width:95vw;max-height:92vh;overflow-y:auto;">
        <div style="padding:16px 20px;border-bottom:1px solid var(--border);display:flex;justify-content:space-between;align-items:center;background:var(--secondary-surface,#F0F4F6);">
          <div>
            <span style="font-size:11px;font-weight:700;letter-spacing:0.05em;color:var(--primary);text-transform:uppercase;">Laboratory Report</span>
            <h3 style="margin:2px 0 0;font-size:16px;">${esc(order.orderNumber)}</h3>
          </div>
          <button type="button" class="admin-button secondary" data-modal-close style="padding:4px 10px;font-size:13px;">✕ Close</button>
        </div>
        <div style="padding:20px;">
          <div style="background:var(--secondary-surface,#F0F4F6);border:1px solid var(--border);border-radius:6px;padding:12px 16px;margin-bottom:16px;display:flex;flex-wrap:wrap;gap:12px;justify-content:space-between;font-size:13px;">
            <div><strong>Patient:</strong> ${esc(pName)} &nbsp;|&nbsp; <strong>MRN:</strong> <code>${esc(patient.mrn || "—")}</code></div>
            <div><strong>Order:</strong> <code>${esc(order.orderNumber)}</code> &nbsp;|&nbsp; <strong>Priority:</strong> <span style="color:${PRIORITY_COLOR[order.priority]};">${esc(order.priority)}</span></div>
            <div><strong>Ordered:</strong> ${fmt(order.orderedAt || order.createdAt)}</div>
          </div>
          <div style="border:1px solid var(--border);border-radius:6px;overflow:hidden;">
            <table class="data-table" style="margin:0;">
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
                ${results.length ? results.map((r) => {
                  const testName = (order.tests || []).find((t) => String(t.testId) === String(r.testId))?.name || "—";
                  return `
                    <tr>
                      <td><strong>${esc(testName)}</strong></td>
                      <td><strong>${esc(r.value)}</strong></td>
                      <td>${esc(r.units || "—")}</td>
                      <td><small>${esc(r.referenceRange || "—")}</small></td>
                      <td>${r.abnormalFlag ? `<span style="font-weight:700;color:${r.abnormalFlag === "CRITICAL" ? "#D14343" : r.abnormalFlag === "HIGH" ? "#D97706" : "#2878B5"};">${esc(r.abnormalFlag)}</span>` : '<span style="color:var(--success);">Normal</span>'}</td>
                      <td><small>${esc(r.enteredBy?.name || "—")}</small></td>
                      <td><small>${esc(r.verifiedBy?.name || "—")}</small></td>
                      <td>${statusBadge(r.status)}</td>
                    </tr>
                  `;
                }).join("") : '<tr><td colspan="8" style="text-align:center;padding:20px;color:var(--muted);">No results entered yet.</td></tr>'}
              </tbody>
            </table>
          </div>
          <div style="display:flex;justify-content:flex-end;margin-top:14px;">
            <button type="button" class="admin-button secondary" data-modal-close>Close</button>
          </div>
        </div>
      </div>
    </div>
  `;

  const close = () => { container.innerHTML = ""; };
  container.querySelectorAll("[data-modal-close]").forEach((b) => b.addEventListener("click", close));
  container.querySelector("[data-modal-backdrop]")?.addEventListener("click", (e) => { if (e.target === e.currentTarget) close(); });
};
