/**
 * Pharmacist Dashboard
 *
 * Full pharmacy workflow for PHARMACIST role:
 *   1. View incoming signed prescriptions from doctors
 *   2. View prescription details (patient, doctor, medicines, dosage)
 *   3. Select medicine batches from stock
 *   4. Dispense medicines — quantity validated against stock
 *   5. Partial dispensing supported
 *   6. Block expired/recalled/insufficient batches
 *
 * Also provides:
 *   - Medicine inventory overview (batch list, low stock, expiring)
 *   - Stock movement history
 *
 * Uses /pharmacy/* API endpoints only.
 * Vanilla JS — no React, no TypeScript.
 */
import { api } from "../../core/api/apiClient.js";
import { showToast } from "../../components/common/Toast.js";
import { statusBadge } from "../../components/common/Table.js";
import { renderReceiveStockForm, bindReceiveStockForm } from "./stockReceiving.js";

const esc = (val = "") =>
  String(val ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

const fmt = (d) => {
  if (!d) return "—";
  try {
    return new Date(d).toLocaleString("en-IN", { dateStyle: "short", timeStyle: "short" });
  } catch {
    return String(d);
  }
};

const fmtDate = (d) => {
  if (!d) return "—";
  try {
    return new Date(d).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
  } catch {
    return String(d);
  }
};

const currency = (n) => (typeof n === "number" ? `₹${n.toFixed(2)}` : "—");

// ─── Main Dashboard Render ────────────────────────────────────────────────────

export const renderPharmacistDashboard = (prescriptions = [], batches = []) => {
  const pending = prescriptions.filter((p) => p.status === "SIGNED").length;
  const partial = prescriptions.filter((p) => p.status === "PARTIALLY_DISPENSED").length;
  const lowStockCount = batches.filter((b) => b.availableQuantity <= 10 && !b.recalled).length;
  const expiredCount = batches.filter((b) => new Date(b.expiryDate) <= new Date()).length;

  return `
    <section class="page-heading">
      <div>
        <h2>Pharmacy — Dispensing Workspace</h2>
        <p>Review incoming prescriptions, dispense medicines and monitor inventory.</p>
      </div>
      <button class="admin-button secondary" data-pharma-refresh-btn title="Refresh prescriptions">Refresh</button>
    </section>

    <section class="metric-grid">
      <article class="metric" style="border-left:3px solid var(--warning);">
        <span style="color:var(--warning);font-weight:600;">Awaiting Dispensing</span>
        <strong style="color:var(--warning);">${pending}</strong>
      </article>
      <article class="metric" style="border-left:3px solid #D97706;">
        <span style="color:#D97706;font-weight:600;">Partially Dispensed</span>
        <strong style="color:#D97706;">${partial}</strong>
      </article>
      <article class="metric" style="border-left:3px solid ${lowStockCount > 0 ? "#D14343" : "var(--success)"};">
        <span style="color:${lowStockCount > 0 ? "#D14343" : "var(--success)"};font-weight:600;">Low Stock Batches</span>
        <strong style="color:${lowStockCount > 0 ? "#D14343" : "var(--success)"};">${lowStockCount}</strong>
      </article>
      <article class="metric" style="border-left:3px solid ${expiredCount > 0 ? "#D14343" : "var(--muted)"};">
        <span style="color:${expiredCount > 0 ? "#D14343" : "var(--muted)"};font-weight:600;">Expired Batches</span>
        <strong style="color:${expiredCount > 0 ? "#D14343" : "var(--muted)"};">${expiredCount}</strong>
      </article>
    </section>

    <!-- Tabs -->
    <section class="data-panel" style="margin-top:20px;">
      <div style="display:flex;gap:4px;border-bottom:2px solid var(--border);margin-bottom:16px;" data-pharma-tabs>
        <button type="button" class="tab-btn active" data-tab="tab-prescriptions" style="padding:8px 16px;border:none;background:transparent;border-bottom:2px solid var(--primary);font-weight:600;color:var(--primary);cursor:pointer;">Prescriptions (${prescriptions.length})</button>
        <button type="button" class="tab-btn" data-tab="tab-inventory" style="padding:8px 16px;border:none;background:transparent;font-weight:600;color:var(--muted);cursor:pointer;">Inventory</button>
      </div>

      <!-- TAB: Prescriptions -->
      <div id="tab-prescriptions" class="pharma-tab-content">
        <div class="admin-toolbar" style="display:flex;flex-wrap:wrap;gap:12px;justify-content:space-between;align-items:center;margin-bottom:12px;">
          <div class="table-search" style="flex:1;min-width:260px;margin:0;">
            <input type="search" placeholder="Search by patient name, MRN or prescription number…" data-pharma-search />
          </div>
          <div class="tab-group" style="display:inline-flex;gap:4px;background:var(--secondary-surface,#F0F4F6);padding:4px;border-radius:6px;" data-pharma-status-tabs>
            <button type="button" class="tab-btn active" data-filter="ALL" style="padding:6px 12px;border:none;background:var(--surface,#fff);border-radius:4px;cursor:pointer;font-weight:500;font-size:13px;">All (${prescriptions.length})</button>
            <button type="button" class="tab-btn" data-filter="SIGNED" style="padding:6px 12px;border:none;background:transparent;border-radius:4px;cursor:pointer;font-size:13px;">New (${pending})</button>
            <button type="button" class="tab-btn" data-filter="PARTIALLY_DISPENSED" style="padding:6px 12px;border:none;background:transparent;border-radius:4px;cursor:pointer;font-size:13px;">Partial (${partial})</button>
            <button type="button" class="tab-btn" data-filter="DISPENSED" style="padding:6px 12px;border:none;background:transparent;border-radius:4px;cursor:pointer;font-size:13px;">Dispensed</button>
          </div>
        </div>
        <div data-pharma-table-wrapper>
          ${renderPrescriptionsTable(prescriptions)}
        </div>
      </div>

      <!-- TAB: Inventory -->
      <div id="tab-inventory" class="pharma-tab-content" style="display:none;">
        ${renderInventoryPanel(batches)}
      </div>
    </section>

    <div data-pharma-modal-container></div>
  `;
};

// ─── Prescriptions Table ──────────────────────────────────────────────────────

export const renderPrescriptionsTable = (prescriptions = []) => {
  if (!prescriptions.length) {
    return `<section class="admin-state"><h2>No prescriptions found</h2><p>Signed prescriptions from doctors will appear here.</p></section>`;
  }

  return `
    <div class="table-scroll">
      <table class="data-table">
        <thead>
          <tr>
            <th>Rx Number</th>
            <th>Patient</th>
            <th>Prescribed by</th>
            <th>Medicines</th>
            <th>Date</th>
            <th>Status</th>
            <th style="text-align:right;">Actions</th>
          </tr>
        </thead>
        <tbody>
          ${prescriptions.map((rx) => {
            const patient = rx.patientId || {};
            const pName = `${patient.firstName || ""} ${patient.lastName || ""}`.trim() || "Patient";
            const doctor = rx.doctorId || {};
            const docName = doctor.userId?.name || "Doctor";
            const medicines = (rx.items || []).map((i) => esc(i.medicineName)).join(", ") || "—";

            return `
              <tr data-rx-row="${rx._id}">
                <td><code>${esc(rx.prescriptionNumber || "—")}</code></td>
                <td>
                  <div style="font-weight:600;">${esc(pName)}</div>
                  <small style="color:var(--muted);">${esc(patient.mrn || "—")}</small>
                </td>
                <td><small>Dr. ${esc(docName)}</small></td>
                <td><small>${medicines}</small></td>
                <td><small>${fmt(rx.createdAt)}</small></td>
                <td>${statusBadge(rx.status)}</td>
                <td style="text-align:right;">
                  <div style="display:inline-flex;gap:6px;justify-content:flex-end;">
                    ${["SIGNED", "PARTIALLY_DISPENSED"].includes(rx.status)
                      ? `<button type="button" class="admin-action-btn" style="background:var(--primary);color:#fff;border-color:var(--primary);" data-action="dispense" data-id="${rx._id}">Dispense</button>`
                      : ""}
                    <button type="button" class="admin-action-btn" data-action="view-rx" data-id="${rx._id}">View</button>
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

// ─── Inventory Panel ──────────────────────────────────────────────────────────

const renderInventoryPanel = (batches = []) => {
  const now = new Date();
  return `
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;flex-wrap:wrap;gap:8px;">
      <p style="margin:0;font-size:13px;color:var(--muted);">Active, low-stock and expired stock batches in your hospital pharmacy.</p>
      <button type="button" class="admin-button primary" data-pharma-receive-btn>+ Receive Stock</button>
    </div>
    ${!batches.length
      ? `<section class="admin-state"><h2>No inventory batches found</h2><p>Click "+ Receive Stock" to add a batch for a medicine in the catalogue.</p></section>`
      : `
    <div class="table-scroll">
      <table class="data-table">
        <thead>
          <tr>
            <th>Medicine</th>
            <th>Batch No.</th>
            <th>Strength / Form</th>
            <th>Expiry</th>
            <th>Available</th>
            <th>Selling Price</th>
            <th>Status</th>
          </tr>
        </thead>
        <tbody>
          ${batches.map((b) => {
            const med = b.medicineId || {};
            const isExpired = new Date(b.expiryDate) <= now;
            const isLow = b.availableQuantity <= 10;
            const statusLabel = b.recalled ? "Recalled" : isExpired ? "Expired" : isLow ? "Low Stock" : "Active";
            const statusColor = b.recalled || isExpired ? "#D14343" : isLow ? "#D97706" : "#25835A";

            return `
              <tr>
                <td><strong>${esc(med.name || "—")}</strong><br/><small style="color:var(--muted);">${esc(med.unit || "")}</small></td>
                <td><code>${esc(b.batchNumber)}</code></td>
                <td><small>${esc(med.strength || "—")}</small></td>
                <td>
                  <span style="color:${isExpired ? "#D14343" : "var(--text-primary)"};">
                    ${fmtDate(b.expiryDate)}
                  </span>
                </td>
                <td>
                  <strong style="color:${isLow && !isExpired && !b.recalled ? "#D97706" : "var(--text-primary)"};">
                    ${b.availableQuantity}
                  </strong>
                </td>
                <td>${currency(b.sellingPrice)}</td>
                <td><span style="font-size:12px;font-weight:600;color:${statusColor};">${statusLabel}</span></td>
              </tr>
            `;
          }).join("")}
        </tbody>
      </table>
    </div>`}
  `;
};

// ─── Bind ─────────────────────────────────────────────────────────────────────

export const bindPharmacistDashboard = (prescriptions = [], batches = [], onRefresh = () => {}) => {
  const tableWrapper = document.querySelector("[data-pharma-table-wrapper]");
  const modalContainer = document.querySelector("[data-pharma-modal-container]");
  const searchInput = document.querySelector("[data-pharma-search]");

  let currentFilter = "ALL";
  let currentSearch = "";

  const applyFilters = () => {
    let filtered = [...prescriptions];
    if (currentFilter !== "ALL") {
      filtered = filtered.filter((p) => p.status === currentFilter);
    }
    if (currentSearch) {
      const q = currentSearch.toLowerCase();
      filtered = filtered.filter((p) => {
        const pat = p.patientId || {};
        const pName = `${pat.firstName || ""} ${pat.lastName || ""}`.toLowerCase();
        const mrn = (pat.mrn || "").toLowerCase();
        const rxNum = (p.prescriptionNumber || "").toLowerCase();
        return pName.includes(q) || mrn.includes(q) || rxNum.includes(q);
      });
    }
    if (tableWrapper) {
      tableWrapper.innerHTML = renderPrescriptionsTable(filtered);
      bindTableActions();
    }
  };

  const bindTableActions = () => {
    // Dispense
    document.querySelectorAll('[data-action="dispense"]').forEach((btn) => {
      btn.addEventListener("click", async () => {
        const rxId = btn.getAttribute("data-id");
        const rx = prescriptions.find((p) => p._id === rxId);
        if (!rx) return;
        openDispenseModal(modalContainer, rx, batches, onRefresh);
      });
    });

    // View Prescription
    document.querySelectorAll('[data-action="view-rx"]').forEach((btn) => {
      btn.addEventListener("click", async () => {
        const rxId = btn.getAttribute("data-id");
        const rx = prescriptions.find((p) => p._id === rxId);
        if (!rx) return;
        openViewRxModal(modalContainer, rx);
      });
    });
  };

  // Search
  searchInput?.addEventListener("input", (e) => {
    currentSearch = e.target.value.trim();
    applyFilters();
  });

  // Status tabs
  document.querySelectorAll("[data-pharma-status-tabs] .tab-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll("[data-pharma-status-tabs] .tab-btn").forEach((b) => {
        b.classList.remove("active");
        b.style.background = "transparent";
      });
      btn.classList.add("active");
      btn.style.background = "var(--surface, #fff)";
      currentFilter = btn.getAttribute("data-filter") || "ALL";
      applyFilters();
    });
  });

  // Main tabs (Prescriptions / Inventory)
  document.querySelectorAll("[data-pharma-tabs] .tab-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const targetTab = btn.getAttribute("data-tab");
      document.querySelectorAll("[data-pharma-tabs] .tab-btn").forEach((b) => {
        b.classList.remove("active");
        b.style.borderBottom = "none";
        b.style.color = "var(--muted)";
      });
      btn.classList.add("active");
      btn.style.borderBottom = "2px solid var(--primary)";
      btn.style.color = "var(--primary)";
      document.querySelectorAll(".pharma-tab-content").forEach((tab) => {
        tab.style.display = tab.id === targetTab ? "block" : "none";
      });
    });
  });

  // Refresh
  document.querySelector("[data-pharma-refresh-btn]")?.addEventListener("click", onRefresh);

  // Receive Stock modal
  document.querySelector("[data-pharma-receive-btn]")?.addEventListener("click", async () => {
    if (!modalContainer) return;
    let medicines = [];
    try {
      const res = await api.get("/pharmacy/medicines");
      medicines = res.medicines || [];
    } catch { /* ignore */ }

    modalContainer.innerHTML = `
      <div class="modal-backdrop" data-modal-backdrop>
        <div class="modal-card" style="max-width:680px;width:95vw;max-height:92vh;overflow-y:auto;">
          <div style="padding:16px 20px;border-bottom:1px solid var(--border);display:flex;justify-content:space-between;align-items:center;background:var(--secondary-surface,#F0F4F6);">
            <h3 style="margin:0;font-size:16px;">Receive Stock Batch</h3>
            <button type="button" class="admin-button secondary" data-modal-close style="padding:4px 10px;font-size:13px;">✕ Close</button>
          </div>
          <div style="padding:20px;">
            ${renderReceiveStockForm(medicines)}
          </div>
        </div>
      </div>
    `;
    const close = () => { modalContainer.innerHTML = ""; };
    modalContainer.querySelectorAll("[data-modal-close]").forEach((b) => b.addEventListener("click", close));
    modalContainer.querySelector("[data-modal-backdrop]")?.addEventListener("click", (e) => {
      if (e.target === e.currentTarget) close();
    });
    bindReceiveStockForm(modalContainer, () => {
      close();
      onRefresh();
    });
  });

  bindTableActions();
};

// ─── Dispense Modal ───────────────────────────────────────────────────────────

const openDispenseModal = async (container, rx, allBatches, onRefresh) => {
  if (!container) return;

  const patient = rx.patientId || {};
  const pName = `${patient.firstName || ""} ${patient.lastName || ""}`.trim() || "Patient";
  const doctor = rx.doctorId || {};
  const docName = doctor.userId?.name || "Doctor";

  // Fetch medicines to map names to batches
  let medicines = [];
  try {
    const res = await api.get("/pharmacy/medicines");
    medicines = res.medicines || [];
  } catch { /* ignore */ }

  const medicineNameMap = new Map(medicines.map((m) => [m.name?.toLowerCase(), m._id]));

  // Build medicine → batch options
  // For each prescription item, find matching active, unexpired batches
  const now = new Date();
  const availableBatches = allBatches.filter((b) => !b.recalled && new Date(b.expiryDate) > now && b.availableQuantity > 0);

  container.innerHTML = `
    <div class="modal-backdrop" data-modal-backdrop>
      <div class="modal-card" style="max-width:800px;width:95vw;max-height:92vh;overflow-y:auto;">
        <div style="padding:16px 20px;border-bottom:1px solid var(--border);display:flex;justify-content:space-between;align-items:center;background:var(--secondary-surface,#F0F4F6);">
          <div>
            <span style="font-size:11px;font-weight:700;letter-spacing:0.05em;color:var(--primary);text-transform:uppercase;">Dispense Prescription</span>
            <h3 style="margin:2px 0 0;font-size:16px;">${esc(rx.prescriptionNumber)}</h3>
          </div>
          <button type="button" class="admin-button secondary" data-modal-close style="padding:4px 10px;font-size:13px;">✕ Close</button>
        </div>
        <div style="padding:20px;">
          <div style="background:var(--secondary-surface,#F0F4F6);border:1px solid var(--border);border-radius:6px;padding:12px 16px;margin-bottom:16px;font-size:13px;display:flex;flex-wrap:wrap;gap:12px;">
            <div><strong>Patient:</strong> ${esc(pName)} &nbsp;|&nbsp; <code>${esc(patient.mrn || "—")}</code></div>
            <div><strong>Prescribed by:</strong> Dr. ${esc(docName)}</div>
            <div><strong>Date:</strong> ${fmt(rx.createdAt)}</div>
          </div>

          <p style="font-size:13px;color:var(--muted);margin:0 0 14px;">
            Select the batch and quantity to dispense for each medicine. Only active, unexpired batches with sufficient stock are shown.
          </p>

          <div style="display:flex;flex-direction:column;gap:14px;" data-dispense-items>
            ${(rx.items || []).map((item, idx) => {
              // Find batches whose medicine name matches the prescription item name
              const matchedMedId = medicineNameMap.get(item.medicineName?.toLowerCase());
              const itemBatches = matchedMedId
                ? availableBatches.filter((b) => String(b.medicineId?._id || b.medicineId) === String(matchedMedId))
                : [];

              return `
                <div style="border:1px solid var(--border);border-radius:8px;padding:14px;" data-dispense-item="${idx}">
                  <div style="display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:10px;flex-wrap:wrap;gap:8px;">
                    <div>
                      <strong style="font-size:14px;">${esc(item.medicineName)}</strong>
                      ${item.strength ? `<small style="color:var(--muted);margin-left:8px;">${esc(item.strength)}</small>` : ""}
                    </div>
                    <div style="font-size:12px;color:var(--muted);">
                      ${esc(item.dosage)} | ${esc(item.frequency)} | ${esc(item.duration)} | ${esc(item.route || "ORAL")} | Qty: <strong>${item.quantity}</strong>
                    </div>
                  </div>
                  ${item.instructions ? `<p style="margin:0 0 10px;font-size:12px;color:var(--muted);">Instructions: ${esc(item.instructions)}</p>` : ""}

                  ${itemBatches.length ? `
                    <div style="display:grid;grid-template-columns:2fr 1fr;gap:10px;align-items:end;">
                      <label class="admin-field" style="margin:0;">
                        <span>Select Batch *</span>
                        <select name="batchId_${idx}" data-batch-select="${idx}" required>
                          <option value="">— Select batch —</option>
                          ${itemBatches.map((b) => `
                            <option value="${b._id}" data-medicine-id="${b.medicineId?._id || b.medicineId}" data-price="${b.sellingPrice}" data-available="${b.availableQuantity}">
                              ${esc(b.batchNumber)} · Avail: ${b.availableQuantity} · Exp: ${fmtDate(b.expiryDate)} · ₹${b.sellingPrice}/unit
                            </option>
                          `).join("")}
                        </select>
                      </label>
                      <label class="admin-field" style="margin:0;">
                        <span>Quantity to Dispense *</span>
                        <input type="number" name="qty_${idx}" data-qty-input="${idx}" min="1" max="${item.quantity}" value="${item.quantity}" style="width:100%;" />
                      </label>
                    </div>
                    <input type="hidden" name="item_index_${idx}" value="${idx}" />
                  ` : `
                    <div style="background:#FFF3CD;border:1px solid #D97706;border-radius:4px;padding:8px 12px;font-size:12px;color:#92400E;">
                      ⚠ No available batch found for <strong>${esc(item.medicineName)}</strong>. 
                      Ensure the medicine is stocked and the batch has not expired or been recalled.
                    </div>
                  `}
                </div>
              `;
            }).join("")}
          </div>

          ${(rx.items || []).some((item) => {
            const matchedMedId = medicineNameMap.get(item.medicineName?.toLowerCase());
            return matchedMedId && availableBatches.some((b) => String(b.medicineId?._id || b.medicineId) === String(matchedMedId));
          }) ? `
            <div style="display:flex;justify-content:flex-end;gap:10px;margin-top:20px;border-top:1px solid var(--border);padding-top:14px;">
              <button type="button" class="admin-button secondary" data-modal-close>Cancel</button>
              <button type="button" class="admin-button primary" data-confirm-dispense-btn>Confirm Dispensing</button>
            </div>
          ` : `
            <div style="margin-top:16px;padding:12px;background:#FFF3CD;border:1px solid #D97706;border-radius:6px;font-size:13px;color:#92400E;">
              ⚠ No dispensable items found. Ensure medicines are in stock before dispensing.
            </div>
          `}
        </div>
      </div>
    </div>
  `;

  const close = () => { container.innerHTML = ""; };
  container.querySelectorAll("[data-modal-close]").forEach((b) => b.addEventListener("click", close));
  container.querySelector("[data-modal-backdrop]")?.addEventListener("click", (e) => { if (e.target === e.currentTarget) close(); });

  // Dispense confirmation
  container.querySelector("[data-confirm-dispense-btn]")?.addEventListener("click", async () => {
    const dispenseItems = [];

    for (let idx = 0; idx < (rx.items || []).length; idx++) {
      const batchSelect = container.querySelector(`[data-batch-select="${idx}"]`);
      const qtyInput = container.querySelector(`[data-qty-input="${idx}"]`);

      if (!batchSelect || !qtyInput) continue;

      const batchId = batchSelect.value;
      if (!batchId) continue; // Skip items with no batch selected

      const selectedOption = batchSelect.options[batchSelect.selectedIndex];
      const medicineId = selectedOption?.getAttribute("data-medicine-id");
      const available = parseInt(selectedOption?.getAttribute("data-available") || "0", 10);
      const qty = parseInt(qtyInput.value, 10);
      const prescribed = (rx.items || [])[idx]?.quantity || 1;

      if (!medicineId || !qty || qty < 1) {
        showToast("Invalid quantity for one or more items", "warning");
        return;
      }
      if (qty > available) {
        showToast(`Insufficient stock for ${(rx.items || [])[idx]?.medicineName || "item"}: only ${available} available`, "error");
        return;
      }
      if (qty > prescribed) {
        showToast(`Cannot dispense more than prescribed quantity (${prescribed}) for ${(rx.items || [])[idx]?.medicineName || "item"}`, "error");
        return;
      }

      dispenseItems.push({
        prescriptionItemIndex: idx,
        medicineId,
        batchId,
        quantity: qty,
      });
    }

    if (!dispenseItems.length) {
      showToast("Select at least one batch to dispense", "warning");
      return;
    }

    const confirmBtn = container.querySelector("[data-confirm-dispense-btn]");
    if (confirmBtn) { confirmBtn.disabled = true; confirmBtn.textContent = "Dispensing…"; }

    try {
      await api.post("/pharmacy/dispensations", {
        prescriptionId: rx._id,
        items: dispenseItems,
      });
      showToast("Prescription dispensed successfully", "success");
      close();
      onRefresh();
    } catch (err) {
      showToast(err.message, "error");
      if (confirmBtn) { confirmBtn.disabled = false; confirmBtn.textContent = "Confirm Dispensing"; }
    }
  });
};

// ─── View Prescription Modal ──────────────────────────────────────────────────

const openViewRxModal = (container, rx) => {
  if (!container) return;

  const patient = rx.patientId || {};
  const pName = `${patient.firstName || ""} ${patient.lastName || ""}`.trim() || "Patient";
  const doctor = rx.doctorId || {};
  const docName = doctor.userId?.name || "Doctor";

  container.innerHTML = `
    <div class="modal-backdrop" data-modal-backdrop>
      <div class="modal-card" style="max-width:680px;width:95vw;max-height:92vh;overflow-y:auto;">
        <div style="padding:16px 20px;border-bottom:1px solid var(--border);display:flex;justify-content:space-between;align-items:center;background:var(--secondary-surface,#F0F4F6);">
          <div>
            <span style="font-size:11px;font-weight:700;letter-spacing:0.05em;color:var(--primary);text-transform:uppercase;">Prescription Detail</span>
            <h3 style="margin:2px 0 0;font-size:16px;">${esc(rx.prescriptionNumber)}</h3>
          </div>
          <button type="button" class="admin-button secondary" data-modal-close style="padding:4px 10px;font-size:13px;">✕ Close</button>
        </div>
        <div style="padding:20px;">
          <div style="background:var(--secondary-surface,#F0F4F6);border:1px solid var(--border);border-radius:6px;padding:12px 16px;margin-bottom:16px;font-size:13px;display:grid;grid-template-columns:1fr 1fr;gap:8px;">
            <div><strong>Patient:</strong> ${esc(pName)}</div>
            <div><strong>MRN:</strong> <code>${esc(patient.mrn || "—")}</code></div>
            <div><strong>Prescribed by:</strong> Dr. ${esc(docName)}</div>
            <div><strong>Date:</strong> ${fmt(rx.createdAt)}</div>
            <div><strong>Status:</strong> ${statusBadge(rx.status)}</div>
            ${rx.signedAt ? `<div><strong>Signed:</strong> ${fmt(rx.signedAt)}</div>` : ""}
          </div>

          <div style="border:1px solid var(--border);border-radius:6px;overflow:hidden;margin-bottom:16px;">
            <table class="data-table" style="margin:0;">
              <thead>
                <tr>
                  <th>Medicine</th>
                  <th>Dosage</th>
                  <th>Frequency</th>
                  <th>Duration</th>
                  <th>Route</th>
                  <th>Qty</th>
                </tr>
              </thead>
              <tbody>
                ${(rx.items || []).map((item) => `
                  <tr>
                    <td><strong>${esc(item.medicineName)}</strong>${item.strength ? `<br/><small style="color:var(--muted);">${esc(item.strength)}</small>` : ""}</td>
                    <td>${esc(item.dosage)}</td>
                    <td>${esc(item.frequency)}</td>
                    <td>${esc(item.duration)}</td>
                    <td>${esc(item.route || "ORAL")}</td>
                    <td><strong>${item.quantity}</strong></td>
                  </tr>
                  ${item.instructions ? `<tr><td colspan="6" style="font-size:12px;color:var(--muted);padding-top:0;">Instructions: ${esc(item.instructions)}</td></tr>` : ""}
                `).join("")}
              </tbody>
            </table>
          </div>

          ${rx.notes ? `
            <div style="background:var(--secondary-surface,#F0F4F6);border-radius:6px;padding:12px;font-size:13px;margin-bottom:14px;">
              <strong>Notes:</strong> ${esc(rx.notes)}
            </div>
          ` : ""}

          <div style="display:flex;justify-content:flex-end;">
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
