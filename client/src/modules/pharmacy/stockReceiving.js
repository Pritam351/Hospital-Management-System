/**
 * Stock Receiving — Hospital Admin & Pharmacist
 *
 * Renders a "Receive Stock / Add Batch" panel for authorised users
 * (HOSPITAL_ADMIN and PHARMACIST) alongside the medicine catalogue.
 *
 * Uses existing endpoints:
 *   - POST /pharmacy/medicines (add medicine to catalogue)
 *   - POST /pharmacy/batches   (receive stock batch + StockMovement RECEIPT)
 *
 * Vanilla JS — no React, no TypeScript.
 */
import { api } from "../../core/api/apiClient.js";
import { showToast } from "../../components/common/Toast.js";

const esc = (val = "") =>
  String(val ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

const fmtDate = (d) => {
  if (!d) return "—";
  try {
    return new Date(d).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
  } catch {
    return String(d);
  }
};

const currency = (n) => (typeof n === "number" ? `₹${n.toFixed(2)}` : "—");

// ─── Render the full Hospital Admin pharmacy page ─────────────────────────────

export const renderHospitalAdminPharmacy = (medicines = [], batches = []) => {
  const now = new Date();
  const activeBatches = batches.filter((b) => !b.recalled && new Date(b.expiryDate) > now && b.availableQuantity > 0);
  const expiredCount = batches.filter((b) => new Date(b.expiryDate) <= now).length;
  const lowCount = batches.filter((b) => b.availableQuantity <= 10 && !b.recalled && new Date(b.expiryDate) > now).length;

  // Map medicineId -> total available stock across active unexpired batches
  const stockByMed = new Map();
  for (const b of activeBatches) {
    const medId = String(b.medicineId?._id || b.medicineId || "");
    if (!medId) continue;
    stockByMed.set(medId, (stockByMed.get(medId) || 0) + (b.availableQuantity || 0));
  }

  return `
    <section class="page-heading">
      <div>
        <h2>Pharmacy — Medicine Inventory</h2>
        <p>Manage the medicine catalogue and receive stock batches for the pharmacy.</p>
      </div>
      <div style="display:flex;gap:8px;align-items:center;">
        <button class="admin-button primary" data-add-medicine-btn>+ Add Medicine</button>
        <button class="admin-button secondary" data-pharma-admin-refresh title="Refresh">Refresh</button>
      </div>
    </section>

    <section class="metric-grid">
      <article class="metric" style="border-left:3px solid var(--primary);">
        <span style="color:var(--primary);font-weight:600;">Medicines in Catalogue</span>
        <strong>${medicines.length}</strong>
      </article>
      <article class="metric" style="border-left:3px solid var(--success);">
        <span style="color:var(--success);font-weight:600;">Active Batches</span>
        <strong style="color:var(--success);">${activeBatches.length}</strong>
      </article>
      <article class="metric" style="border-left:3px solid ${lowCount > 0 ? "#D97706" : "var(--muted)"};">
        <span style="color:${lowCount > 0 ? "#D97706" : "var(--muted)"};font-weight:600;">Low Stock</span>
        <strong style="color:${lowCount > 0 ? "#D97706" : "var(--muted)"};">${lowCount}</strong>
      </article>
      <article class="metric" style="border-left:3px solid ${expiredCount > 0 ? "#D14343" : "var(--muted)"};">
        <span style="color:${expiredCount > 0 ? "#D14343" : "var(--muted)"};font-weight:600;">Expired Batches</span>
        <strong style="color:${expiredCount > 0 ? "#D14343" : "var(--muted)"};">${expiredCount}</strong>
      </article>
    </section>

    <!-- Tabs -->
    <section class="data-panel" style="margin-top:20px;">
      <div style="display:flex;gap:4px;border-bottom:2px solid var(--border);margin-bottom:16px;" data-pharma-admin-tabs>
        <button type="button" class="tab-btn active" data-tab="tab-catalogue"
          style="padding:8px 16px;border:none;background:transparent;border-bottom:2px solid var(--primary);font-weight:600;color:var(--primary);cursor:pointer;">
          Medicine Catalogue (${medicines.length})
        </button>
        <button type="button" class="tab-btn" data-tab="tab-batches"
          style="padding:8px 16px;border:none;background:transparent;font-weight:600;color:var(--muted);cursor:pointer;">
          Stock Batches (${batches.length})
        </button>
        <button type="button" class="tab-btn" data-tab="tab-receive"
          style="padding:8px 16px;border:none;background:transparent;font-weight:600;color:var(--muted);cursor:pointer;">
          Receive Stock
        </button>
      </div>

      <!-- TAB: Medicine Catalogue -->
      <div id="tab-catalogue" class="pharma-admin-tab-content">
        ${renderMedicineCatalogueTable(medicines, stockByMed)}
      </div>

      <!-- TAB: Stock Batches -->
      <div id="tab-batches" class="pharma-admin-tab-content" style="display:none;">
        ${renderBatchTable(batches)}
      </div>

      <!-- TAB: Receive Stock -->
      <div id="tab-receive" class="pharma-admin-tab-content" style="display:none;">
        ${renderReceiveStockForm(medicines)}
      </div>
    </section>

    <div data-pharma-admin-modal></div>
  `;
};

// ─── Medicine Catalogue Table ─────────────────────────────────────────────────

const renderMedicineCatalogueTable = (medicines = [], stockByMed = new Map()) => {
  if (!medicines.length) {
    return `<section class="admin-state"><h2>No medicines in catalogue</h2><p>Click "+ Add Medicine" to add a medicine to the hospital catalogue.</p></section>`;
  }
  return `
    <div class="table-scroll">
      <table class="data-table">
        <thead>
          <tr>
            <th>Medicine Name</th>
            <th>Generic Name</th>
            <th>Strength</th>
            <th>Dosage Form</th>
            <th>Available Stock</th>
            <th>Status</th>
            <th style="text-align:right;">Action</th>
          </tr>
        </thead>
        <tbody>
          ${medicines.map((m) => {
            const avail = stockByMed.get(String(m._id)) || 0;
            return `
            <tr>
              <td>
                <strong>${esc(m.name)}</strong>
                ${m.manufacturer ? `<br/><small style="color:var(--muted);">${esc(m.manufacturer)}</small>` : ""}
              </td>
              <td><small style="color:var(--muted);">${esc(m.genericName || "—")}</small></td>
              <td>${esc(m.strength || "—")}</td>
              <td>${esc(m.dosageForm || "—")}</td>
              <td>
                <strong style="color:${avail > 0 ? "var(--success)" : "#D97706"};">${avail} ${esc(m.unit || "units")}</strong>
                ${avail === 0 ? `<br/><small style="color:#D97706;">No active batch</small>` : ""}
              </td>
              <td>
                <span style="font-size:12px;font-weight:600;color:${m.isActive !== false ? "var(--success)" : "var(--muted)"};">
                  ${m.isActive !== false ? "Active" : "Inactive"}
                </span>
              </td>
              <td style="text-align:right;">
                ${m.isActive !== false
                  ? `<button type="button" class="admin-action-btn" data-quick-receive="${m._id}">+ Receive Batch</button>`
                  : ""}
              </td>
            </tr>
          `;
          }).join("")}
        </tbody>
      </table>
    </div>
  `;
};

// ─── Batch Table ──────────────────────────────────────────────────────────────

const renderBatchTable = (batches = []) => {
  if (!batches.length) {
    return `<section class="admin-state"><h2>No batches received</h2><p>Use the "Receive Stock" tab to add a new batch for a medicine.</p></section>`;
  }
  const now = new Date();
  return `
    <div class="table-scroll">
      <table class="data-table">
        <thead>
          <tr>
            <th>Medicine</th>
            <th>Batch No.</th>
            <th>Expiry</th>
            <th>Initial Qty</th>
            <th>Available</th>
            <th>Purchase Price</th>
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
                <td>
                  <strong>${esc(med.name || "—")}</strong><br/>
                  <small style="color:var(--muted);">${esc(med.strength || "")} ${esc(med.unit || "")}</small>
                </td>
                <td><code>${esc(b.batchNumber)}</code></td>
                <td>
                  <span style="color:${isExpired ? "#D14343" : "var(--text-primary)"};">${fmtDate(b.expiryDate)}</span>
                </td>
                <td>${b.initialQuantity}</td>
                <td>
                  <strong style="color:${isLow && !isExpired && !b.recalled ? "#D97706" : "var(--text-primary)"};">
                    ${b.availableQuantity}
                  </strong>
                </td>
                <td>${currency(b.purchasePrice)}</td>
                <td>${currency(b.sellingPrice)}</td>
                <td><span style="font-size:12px;font-weight:600;color:${statusColor};">${statusLabel}</span></td>
              </tr>
            `;
          }).join("")}
        </tbody>
      </table>
    </div>
  `;
};

// ─── Receive Stock Form (Reusable for Hospital Admin & Pharmacist) ────────────

export const renderReceiveStockForm = (medicines = [], preselectedMedicineId = "") => {
  const activeMedicines = medicines.filter((m) => m.isActive !== false);

  return `
    <div style="max-width:640px;">
      <div style="background:var(--secondary-surface,#F0F4F6);border:1px solid var(--border);border-radius:8px;padding:20px;">
        <h3 style="margin:0 0 4px;font-size:16px;">Receive Stock Batch</h3>
        <p style="margin:0 0 20px;font-size:13px;color:var(--muted);">
          Add a new stock batch for a medicine in the catalogue. The batch will immediately appear
          in the pharmacist inventory.
        </p>

        ${activeMedicines.length === 0 ? `
          <div style="background:#FFF3CD;border:1px solid #D97706;border-radius:6px;padding:12px;font-size:13px;color:#92400E;">
            ⚠ No active medicines in the catalogue. Add medicines to the catalogue before receiving stock.
          </div>
        ` : `
          <form data-receive-stock-form>
            <div class="admin-field">
              <span>Medicine *</span>
              <select name="medicineId" required>
                <option value="">— Select medicine —</option>
                ${activeMedicines.map((m) => `
                  <option value="${m._id}" ${String(m._id) === String(preselectedMedicineId) ? "selected" : ""}>
                    ${esc(m.name)}${m.strength ? ` · ${esc(m.strength)}` : ""}${m.dosageForm ? ` (${esc(m.dosageForm)})` : ""}
                  </option>
                `).join("")}
              </select>
            </div>

            <div class="admin-field">
              <span>Batch Number *</span>
              <input type="text" name="batchNumber" placeholder="e.g. BCH-PAR-2026-001"
                style="text-transform:uppercase;" required />
            </div>

            <div style="display:grid;grid-template-columns:1fr 1fr;gap:16px;">
              <div class="admin-field">
                <span>Manufacturing Date</span>
                <input type="date" name="manufacturingDate" />
              </div>
              <div class="admin-field">
                <span>Expiry Date *</span>
                <input type="date" name="expiryDate" required />
              </div>
            </div>

            <div class="admin-field">
              <span>Initial Quantity *</span>
              <input type="number" name="initialQuantity" min="1" step="1" placeholder="e.g. 100" required />
            </div>

            <div style="display:grid;grid-template-columns:1fr 1fr;gap:16px;">
              <div class="admin-field">
                <span>Purchase Price (₹) *</span>
                <input type="number" name="purchasePrice" min="0" step="0.01" placeholder="0.00" required />
              </div>
              <div class="admin-field">
                <span>Selling Price (₹) *</span>
                <input type="number" name="sellingPrice" min="0" step="0.01" placeholder="0.00" required />
              </div>
            </div>

            <div data-receive-stock-error style="display:none;background:#FEE2E2;border:1px solid #D14343;border-radius:6px;padding:10px 14px;font-size:13px;color:#991B1B;margin-bottom:12px;"></div>

            <div style="display:flex;justify-content:flex-end;gap:10px;margin-top:4px;">
              <button type="reset" class="admin-button secondary">Clear</button>
              <button type="submit" class="admin-button primary" data-receive-submit-btn>Receive Batch</button>
            </div>
          </form>
        `}
      </div>
    </div>
  `;
};

export const bindReceiveStockForm = (root = document, onSuccess = () => {}) => {
  const form = root.querySelector("[data-receive-stock-form]");
  if (!form) return;

  const errorEl = form.querySelector("[data-receive-stock-error]");
  const submitBtn = form.querySelector("[data-receive-submit-btn]");

  const showError = (msg) => {
    if (errorEl) {
      errorEl.textContent = msg;
      errorEl.style.display = "block";
    }
  };
  const clearError = () => {
    if (errorEl) {
      errorEl.textContent = "";
      errorEl.style.display = "none";
    }
  };

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    clearError();

    const data = Object.fromEntries(new FormData(form).entries());

    if (!data.medicineId) { showError("Please select a medicine."); return; }
    if (!data.batchNumber?.trim()) { showError("Batch number is required."); return; }

    const expiry = new Date(data.expiryDate);
    if (isNaN(expiry.getTime()) || expiry <= new Date()) {
      showError("Expiry date must be in the future."); return;
    }

    const qty = parseInt(data.initialQuantity, 10);
    if (!Number.isInteger(qty) || qty < 1) {
      showError("Initial quantity must be a positive whole number."); return;
    }

    const purchasePrice = parseFloat(data.purchasePrice);
    const sellingPrice = parseFloat(data.sellingPrice);
    if (isNaN(purchasePrice) || purchasePrice < 0) {
      showError("Purchase price must be 0 or greater."); return;
    }
    if (isNaN(sellingPrice) || sellingPrice < 0) {
      showError("Selling price must be 0 or greater."); return;
    }

    const payload = {
      medicineId: data.medicineId,
      batchNumber: data.batchNumber.trim().toUpperCase(),
      expiryDate: data.expiryDate,
      initialQuantity: qty,
      purchasePrice,
      sellingPrice,
    };
    if (data.manufacturingDate) payload.manufacturingDate = data.manufacturingDate;

    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = "Receiving…";
    }

    try {
      await api.post("/pharmacy/batches", payload);
      showToast("Stock batch received successfully", "success");
      form.reset();
      clearError();
      onSuccess();
    } catch (err) {
      showError(err.message || "Failed to receive batch. Please try again.");
    } finally {
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.textContent = "Receive Batch";
      }
    }
  });
};

// ─── Add Medicine Modal ───────────────────────────────────────────────────────

const openAddMedicineModal = (container, onSuccess) => {
  if (!container) return;
  container.innerHTML = `
    <div class="modal-backdrop" data-modal-backdrop>
      <div class="modal-card" style="max-width:560px;width:95vw;max-height:90vh;overflow-y:auto;">
        <div style="padding:16px 20px;border-bottom:1px solid var(--border);display:flex;justify-content:space-between;align-items:center;background:var(--secondary-surface,#F0F4F6);">
          <h3 style="margin:0;font-size:16px;">Add Medicine to Catalogue</h3>
          <button type="button" class="admin-button secondary" data-modal-close style="padding:4px 10px;font-size:13px;">✕ Close</button>
        </div>
        <form data-add-medicine-form style="padding:20px;">
          <div class="admin-field">
            <span>Medicine Name *</span>
            <input type="text" name="name" placeholder="e.g. Paracetamol" required />
          </div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;">
            <div class="admin-field">
              <span>Strength *</span>
              <input type="text" name="strength" placeholder="e.g. 500mg" required />
            </div>
            <div class="admin-field">
              <span>Dosage Form *</span>
              <input type="text" name="dosageForm" placeholder="e.g. Tablet, Syrup" required />
            </div>
          </div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;">
            <div class="admin-field">
              <span>Unit *</span>
              <input type="text" name="unit" placeholder="e.g. tablet, bottle" required />
            </div>
            <div class="admin-field">
              <span>Generic Name</span>
              <input type="text" name="genericName" placeholder="e.g. Acetaminophen" />
            </div>
          </div>
          <div class="admin-field">
            <span>Manufacturer</span>
            <input type="text" name="manufacturer" placeholder="e.g. Cipla" />
          </div>
          <p style="font-size:12px;color:var(--muted);margin:6px 0 14px;">
            Note: Adding a medicine creates the catalogue record only. Use "Receive Stock" to add batches.
          </p>
          <div style="display:flex;justify-content:flex-end;gap:10px;">
            <button type="button" class="admin-button secondary" data-modal-close>Cancel</button>
            <button type="submit" class="admin-button primary" data-add-med-submit>Save Medicine</button>
          </div>
        </form>
      </div>
    </div>
  `;

  const close = () => { container.innerHTML = ""; };
  container.querySelectorAll("[data-modal-close]").forEach((b) => b.addEventListener("click", close));
  container.querySelector("[data-modal-backdrop]")?.addEventListener("click", (e) => {
    if (e.target === e.currentTarget) close();
  });

  const form = container.querySelector("[data-add-medicine-form]");
  form?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const btn = form.querySelector("[data-add-med-submit]");
    const payload = Object.fromEntries(new FormData(form).entries());
    if (btn) { btn.disabled = true; btn.textContent = "Saving…"; }
    try {
      await api.post("/pharmacy/medicines", payload);
      showToast("Medicine added to catalogue. Receive a batch to add stock.", "success");
      close();
      onSuccess();
    } catch (err) {
      showToast(err.message || "Failed to add medicine", "error");
      if (btn) { btn.disabled = false; btn.textContent = "Save Medicine"; }
    }
  });
};

// ─── Bind Hospital Admin Pharmacy ─────────────────────────────────────────────

export const bindHospitalAdminPharmacy = (onRefresh = () => {}) => {
  const switchTab = (targetTab) => {
    document.querySelectorAll("[data-pharma-admin-tabs] .tab-btn").forEach((b) => {
      const active = b.getAttribute("data-tab") === targetTab;
      b.classList.toggle("active", active);
      b.style.borderBottom = active ? "2px solid var(--primary)" : "none";
      b.style.color = active ? "var(--primary)" : "var(--muted)";
      b.style.fontWeight = "600";
    });
    document.querySelectorAll(".pharma-admin-tab-content").forEach((tab) => {
      tab.style.display = tab.id === targetTab ? "block" : "none";
    });
  };

  document.querySelectorAll("[data-pharma-admin-tabs] .tab-btn").forEach((btn) => {
    btn.addEventListener("click", () => switchTab(btn.getAttribute("data-tab")));
  });

  // Quick "+ Receive Batch" button from catalogue row
  document.querySelectorAll("[data-quick-receive]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const medId = btn.getAttribute("data-quick-receive");
      switchTab("tab-receive");
      const select = document.querySelector('[data-receive-stock-form] select[name="medicineId"]');
      if (select && medId) select.value = medId;
    });
  });

  // "+ Add Medicine" modal
  const modalContainer = document.querySelector("[data-pharma-admin-modal]");
  document.querySelector("[data-add-medicine-btn]")?.addEventListener("click", () => {
    openAddMedicineModal(modalContainer, onRefresh);
  });

  // Refresh
  document.querySelector("[data-pharma-admin-refresh]")?.addEventListener("click", onRefresh);

  // Bind Receive Stock form
  bindReceiveStockForm(document, onRefresh);
};
