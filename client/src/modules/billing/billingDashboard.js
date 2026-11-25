/**
 * Billing Dashboard
 *
 * Full billing workflow for ACCOUNTANT and RECEPTIONIST roles:
 *   1. View all invoices for the hospital
 *   2. View invoice details with line items
 *   3. Record payment (Cash, Card, UPI) with partial payment support
 *   4. View payment receipts
 *   5. Cancel/refund workflow
 *
 * Uses /billing/* API endpoints only.
 * Vanilla JS — no React, no TypeScript.
 */
import { api } from "../../core/api/apiClient.js";
import { showToast } from "../../components/common/Toast.js";
import { statusBadge } from "../../components/common/Table.js";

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

const currency = (n) => (typeof n === "number" ? `₹${n.toFixed(2)}` : "—");

// ─── Main Dashboard Render ────────────────────────────────────────────────────

export const renderBillingDashboard = (invoices = [], userRole = "") => {
  const pending = invoices.filter((i) => i.status === "ISSUED").length;
  const partial = invoices.filter((i) => i.status === "PARTIALLY_PAID").length;
  const paid = invoices.filter((i) => i.status === "PAID").length;
  const totalOutstanding = invoices
    .filter((i) => ["ISSUED", "PARTIALLY_PAID"].includes(i.status))
    .reduce((sum, i) => sum + (i.outstandingBalance || 0), 0);

  return `
    <section class="page-heading">
      <div>
        <h2>Billing & Payments</h2>
        <p>Manage hospital invoices, record payments and issue receipts.</p>
      </div>
      <button class="admin-button secondary" data-billing-refresh-btn>Refresh</button>
    </section>

    <section class="metric-grid">
      <article class="metric" style="border-left:3px solid var(--warning);">
        <span style="color:var(--warning);font-weight:600;">Pending Payment</span>
        <strong style="color:var(--warning);">${pending}</strong>
      </article>
      <article class="metric" style="border-left:3px solid #D97706;">
        <span style="color:#D97706;font-weight:600;">Partially Paid</span>
        <strong style="color:#D97706;">${partial}</strong>
      </article>
      <article class="metric" style="border-left:3px solid var(--success);">
        <span style="color:var(--success);font-weight:600;">Paid Today</span>
        <strong style="color:var(--success);">${paid}</strong>
      </article>
      <article class="metric" style="border-left:3px solid #D14343;">
        <span style="color:#D14343;font-weight:600;">Outstanding Balance</span>
        <strong style="color:#D14343;">${currency(totalOutstanding)}</strong>
      </article>
    </section>

    <section class="data-panel" style="margin-top:20px;">
      <div class="admin-toolbar" style="display:flex;flex-wrap:wrap;gap:12px;justify-content:space-between;align-items:center;margin-bottom:12px;">
        <div class="table-search" style="flex:1;min-width:260px;margin:0;">
          <input type="search" placeholder="Search by invoice number, patient name or MRN…" data-billing-search />
        </div>
        <div class="tab-group" style="display:inline-flex;gap:4px;background:var(--secondary-surface,#F0F4F6);padding:4px;border-radius:6px;" data-billing-status-tabs>
          <button type="button" class="tab-btn active" data-filter="ALL" style="padding:6px 12px;border:none;background:var(--surface,#fff);border-radius:4px;cursor:pointer;font-weight:500;font-size:13px;">All (${invoices.length})</button>
          <button type="button" class="tab-btn" data-filter="ISSUED" style="padding:6px 12px;border:none;background:transparent;border-radius:4px;cursor:pointer;font-size:13px;">Pending (${pending})</button>
          <button type="button" class="tab-btn" data-filter="PARTIALLY_PAID" style="padding:6px 12px;border:none;background:transparent;border-radius:4px;cursor:pointer;font-size:13px;">Partial (${partial})</button>
          <button type="button" class="tab-btn" data-filter="PAID" style="padding:6px 12px;border:none;background:transparent;border-radius:4px;cursor:pointer;font-size:13px;">Paid (${paid})</button>
          <button type="button" class="tab-btn" data-filter="CANCELLED" style="padding:6px 12px;border:none;background:transparent;border-radius:4px;cursor:pointer;font-size:13px;">Cancelled</button>
        </div>
      </div>

      <div data-billing-table-wrapper>
        ${renderInvoicesTable(invoices, userRole)}
      </div>
    </section>

    <div data-billing-modal-container></div>
  `;
};

// ─── Invoices Table ───────────────────────────────────────────────────────────

export const renderInvoicesTable = (invoices = [], userRole = "") => {
  if (!invoices.length) {
    return `<section class="admin-state"><h2>No invoices found</h2><p>Invoices are generated automatically when lab orders or pharmacy dispensations are completed.</p></section>`;
  }

  const canRecordPayment = ["ACCOUNTANT", "RECEPTIONIST"].includes(userRole);

  return `
    <div class="table-scroll">
      <table class="data-table">
        <thead>
          <tr>
            <th>Invoice No.</th>
            <th>Patient</th>
            <th>Total</th>
            <th>Paid</th>
            <th>Outstanding</th>
            <th>Date</th>
            <th>Status</th>
            <th style="text-align:right;">Actions</th>
          </tr>
        </thead>
        <tbody>
          ${invoices.map((inv) => {
            const patient = inv.patientId || {};
            const pName = typeof patient === "object"
              ? `${patient.firstName || ""} ${patient.lastName || ""}`.trim() || "Patient"
              : "Patient";
            const isPayable = ["ISSUED", "PARTIALLY_PAID"].includes(inv.status);
            const isCancellable = inv.status === "ISSUED" && inv.paidAmount === 0;

            return `
              <tr data-invoice-row="${inv._id}">
                <td><code>${esc(inv.invoiceNumber || "—")}</code></td>
                <td>
                  <div style="font-weight:600;">${esc(pName)}</div>
                  <small style="color:var(--muted);">${esc(patient.mrn || "—")}</small>
                </td>
                <td><strong>${currency(inv.total)}</strong></td>
                <td style="color:var(--success);">${currency(inv.paidAmount)}</td>
                <td style="color:${inv.outstandingBalance > 0 ? "#D14343" : "var(--muted)"};">
                  <strong>${currency(inv.outstandingBalance)}</strong>
                </td>
                <td><small>${fmt(inv.createdAt)}</small></td>
                <td>${statusBadge(inv.status)}</td>
                <td style="text-align:right;">
                  <div style="display:inline-flex;gap:6px;justify-content:flex-end;flex-wrap:wrap;">
                    <button type="button" class="admin-action-btn" data-action="view-invoice" data-id="${inv._id}">View</button>
                    ${canRecordPayment && isPayable
                      ? `<button type="button" class="admin-action-btn" style="background:var(--primary);color:#fff;border-color:var(--primary);" data-action="record-payment" data-id="${inv._id}" data-outstanding="${inv.outstandingBalance}">Record Payment</button>`
                      : ""}
                    ${canRecordPayment && isCancellable
                      ? `<button type="button" class="admin-action-btn" style="color:#D14343;" data-action="cancel-invoice" data-id="${inv._id}">Cancel</button>`
                      : ""}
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

// ─── Bind ─────────────────────────────────────────────────────────────────────

export const bindBillingDashboard = (invoices = [], userRole = "", onRefresh = () => {}) => {
  const tableWrapper = document.querySelector("[data-billing-table-wrapper]");
  const modalContainer = document.querySelector("[data-billing-modal-container]");
  const searchInput = document.querySelector("[data-billing-search]");

  let currentFilter = "ALL";
  let currentSearch = "";

  const applyFilters = () => {
    let filtered = [...invoices];
    if (currentFilter !== "ALL") {
      filtered = filtered.filter((i) => i.status === currentFilter);
    }
    if (currentSearch) {
      const q = currentSearch.toLowerCase();
      filtered = filtered.filter((i) => {
        const pat = i.patientId || {};
        const pName = typeof pat === "object"
          ? `${pat.firstName || ""} ${pat.lastName || ""}`.toLowerCase()
          : "";
        const mrn = (typeof pat === "object" ? pat.mrn || "" : "").toLowerCase();
        const invNum = (i.invoiceNumber || "").toLowerCase();
        return pName.includes(q) || mrn.includes(q) || invNum.includes(q);
      });
    }
    if (tableWrapper) {
      tableWrapper.innerHTML = renderInvoicesTable(filtered, userRole);
      bindTableActions();
    }
  };

  const bindTableActions = () => {
    // View Invoice
    document.querySelectorAll('[data-action="view-invoice"]').forEach((btn) => {
      btn.addEventListener("click", async () => {
        const invId = btn.getAttribute("data-id");
        try {
          const [invRes, paymentsRes] = await Promise.all([
            api.get(`/billing/invoices/${invId}`),
            api.get(`/billing/invoices/${invId}/payments`).catch(() => ({ data: { payments: [] } })),
          ]);
          const invoice = invRes.data?.invoice || invRes.invoice;
          const payments = paymentsRes.data?.payments || paymentsRes.payments || [];
          if (invoice) openViewInvoiceModal(modalContainer, invoice, payments, userRole, onRefresh);
        } catch (err) {
          showToast(err.message, "error");
        }
      });
    });

    // Record Payment
    document.querySelectorAll('[data-action="record-payment"]').forEach((btn) => {
      btn.addEventListener("click", async () => {
        const invId = btn.getAttribute("data-id");
        const outstanding = parseFloat(btn.getAttribute("data-outstanding") || "0");
        try {
          const invRes = await api.get(`/billing/invoices/${invId}`);
          const invoice = invRes.data?.invoice || invRes.invoice;
          if (invoice) openPaymentModal(modalContainer, invoice, outstanding, onRefresh);
        } catch (err) {
          showToast(err.message, "error");
        }
      });
    });

    // Cancel Invoice
    document.querySelectorAll('[data-action="cancel-invoice"]').forEach((btn) => {
      btn.addEventListener("click", async () => {
        const invId = btn.getAttribute("data-id");
        if (!confirm("Cancel this invoice? This action is irreversible for unpaid invoices.")) return;
        btn.disabled = true;
        try {
          await api.patch(`/billing/invoices/${invId}/status`, { status: "CANCELLED" });
          showToast("Invoice cancelled successfully", "success");
          onRefresh();
        } catch (err) {
          showToast(err.message, "error");
          btn.disabled = false;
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
  document.querySelectorAll("[data-billing-status-tabs] .tab-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll("[data-billing-status-tabs] .tab-btn").forEach((b) => {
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
  document.querySelector("[data-billing-refresh-btn]")?.addEventListener("click", onRefresh);

  bindTableActions();
};

// ─── View Invoice Modal ───────────────────────────────────────────────────────

const openViewInvoiceModal = (container, invoice, payments = [], userRole = "", onRefresh = () => {}) => {
  if (!container) return;

  const patient = invoice.patientId || {};
  const pName = typeof patient === "object"
    ? `${patient.firstName || ""} ${patient.lastName || ""}`.trim() || "Patient"
    : "Patient";
  const canRefund = userRole === "ACCOUNTANT" && invoice.paidAmount > 0 && invoice.status !== "REFUNDED";

  container.innerHTML = `
    <div class="modal-backdrop" data-modal-backdrop>
      <div class="modal-card" style="max-width:760px;width:95vw;max-height:92vh;overflow-y:auto;">
        <div style="padding:16px 20px;border-bottom:1px solid var(--border);display:flex;justify-content:space-between;align-items:center;background:var(--secondary-surface,#F0F4F6);">
          <div>
            <span style="font-size:11px;font-weight:700;letter-spacing:0.05em;color:var(--primary);text-transform:uppercase;">Invoice Detail</span>
            <h3 style="margin:2px 0 0;font-size:16px;">${esc(invoice.invoiceNumber)}</h3>
          </div>
          <button type="button" class="admin-button secondary" data-modal-close style="padding:4px 10px;font-size:13px;">✕ Close</button>
        </div>
        <div style="padding:20px;">
          <!-- Patient Info -->
          <div style="background:var(--secondary-surface,#F0F4F6);border:1px solid var(--border);border-radius:6px;padding:12px 16px;margin-bottom:16px;font-size:13px;display:grid;grid-template-columns:1fr 1fr;gap:8px;">
            <div><strong>Patient:</strong> ${esc(pName)}</div>
            <div><strong>MRN:</strong> <code>${esc(patient.mrn || "—")}</code></div>
            <div><strong>Invoice Date:</strong> ${fmt(invoice.createdAt)}</div>
            <div><strong>Status:</strong> ${statusBadge(invoice.status)}</div>
          </div>

          <!-- Line Items -->
          <h4 style="margin:0 0 10px;font-size:14px;">Invoice Items</h4>
          <div style="border:1px solid var(--border);border-radius:6px;overflow:hidden;margin-bottom:16px;">
            <table class="data-table" style="margin:0;">
              <thead>
                <tr>
                  <th>Description</th>
                  <th style="text-align:right;">Unit Price</th>
                  <th style="text-align:right;">Qty</th>
                  <th style="text-align:right;">Discount</th>
                  <th style="text-align:right;">Line Total</th>
                </tr>
              </thead>
              <tbody>
                ${(invoice.items || []).map((item) => `
                  <tr>
                    <td>
                      <strong>${esc(item.description || "—")}</strong>
                      ${item.sourceType ? `<br/><small style="color:var(--muted);">${esc(item.sourceType)}</small>` : ""}
                    </td>
                    <td style="text-align:right;">${currency(item.unitPrice)}</td>
                    <td style="text-align:right;">${item.quantity}</td>
                    <td style="text-align:right;">${item.discount ? currency(item.discount) : "—"}</td>
                    <td style="text-align:right;"><strong>${currency(item.lineTotal)}</strong></td>
                  </tr>
                `).join("")}
              </tbody>
              <tfoot>
                <tr style="border-top:2px solid var(--border);">
                  <td colspan="4" style="text-align:right;font-weight:600;">Total</td>
                  <td style="text-align:right;font-weight:700;">${currency(invoice.total)}</td>
                </tr>
                <tr>
                  <td colspan="4" style="text-align:right;color:var(--success);">Paid</td>
                  <td style="text-align:right;color:var(--success);font-weight:600;">${currency(invoice.paidAmount)}</td>
                </tr>
                <tr>
                  <td colspan="4" style="text-align:right;color:${invoice.outstandingBalance > 0 ? "#D14343" : "var(--muted)"};">Outstanding</td>
                  <td style="text-align:right;color:${invoice.outstandingBalance > 0 ? "#D14343" : "var(--muted)"};font-weight:700;">${currency(invoice.outstandingBalance)}</td>
                </tr>
              </tfoot>
            </table>
          </div>

          <!-- Payment History -->
          ${payments.length ? `
            <h4 style="margin:0 0 10px;font-size:14px;">Payment History</h4>
            <div style="border:1px solid var(--border);border-radius:6px;overflow:hidden;margin-bottom:16px;">
              <table class="data-table" style="margin:0;">
                <thead>
                  <tr>
                    <th>Payment No.</th>
                    <th>Amount</th>
                    <th>Method</th>
                    <th>Reference</th>
                    <th>Date</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  ${payments.map((p) => `
                    <tr>
                      <td><code>${esc(p.paymentNumber || "—")}</code></td>
                      <td><strong style="color:var(--success);">${currency(p.amount)}</strong></td>
                      <td>${esc(p.method || "—")}</td>
                      <td><small>${esc(p.referenceNumber || "—")}</small></td>
                      <td><small>${fmt(p.createdAt)}</small></td>
                      <td>${statusBadge(p.status)}</td>
                    </tr>
                  `).join("")}
                </tbody>
              </table>
            </div>
          ` : ""}

          <div style="display:flex;justify-content:flex-end;gap:10px;margin-top:4px;">
            ${canRefund ? `<button type="button" class="admin-button" style="background:#D14343;color:#fff;border-color:#D14343;" data-refund-invoice-btn data-id="${invoice._id}">Issue Refund</button>` : ""}
            <button type="button" class="admin-button secondary" data-modal-close>Close</button>
          </div>
        </div>
      </div>
    </div>
  `;

  const close = () => { container.innerHTML = ""; };
  container.querySelectorAll("[data-modal-close]").forEach((b) => b.addEventListener("click", close));
  container.querySelector("[data-modal-backdrop]")?.addEventListener("click", (e) => { if (e.target === e.currentTarget) close(); });

  // Refund
  container.querySelector("[data-refund-invoice-btn]")?.addEventListener("click", async () => {
    if (!confirm("Issue a refund for all payments on this invoice? This cannot be undone.")) return;
    const btn = container.querySelector("[data-refund-invoice-btn]");
    btn.disabled = true;
    btn.textContent = "Processing…";
    try {
      await api.patch(`/billing/invoices/${invoice._id}/status`, { status: "REFUNDED" });
      showToast("Refund issued — invoice marked as REFUNDED", "success");
      close();
      onRefresh();
    } catch (err) {
      showToast(err.message, "error");
      btn.disabled = false;
      btn.textContent = "Issue Refund";
    }
  });
};

// ─── Record Payment Modal ─────────────────────────────────────────────────────

const openPaymentModal = (container, invoice, outstanding, onRefresh) => {
  if (!container) return;

  const patient = invoice.patientId || {};
  const pName = typeof patient === "object"
    ? `${patient.firstName || ""} ${patient.lastName || ""}`.trim() || "Patient"
    : "Patient";

  container.innerHTML = `
    <div class="modal-backdrop" data-modal-backdrop>
      <div class="modal-card" style="max-width:520px;width:95vw;">
        <div style="padding:16px 20px;border-bottom:1px solid var(--border);display:flex;justify-content:space-between;align-items:center;background:var(--secondary-surface,#F0F4F6);">
          <div>
            <span style="font-size:11px;font-weight:700;letter-spacing:0.05em;color:var(--primary);text-transform:uppercase;">Record Payment</span>
            <h3 style="margin:2px 0 0;font-size:16px;">${esc(invoice.invoiceNumber)}</h3>
          </div>
          <button type="button" class="admin-button secondary" data-modal-close style="padding:4px 10px;font-size:13px;">✕ Close</button>
        </div>
        <div style="padding:20px;">
          <div style="background:var(--secondary-surface,#F0F4F6);border:1px solid var(--border);border-radius:6px;padding:12px 16px;margin-bottom:16px;font-size:13px;">
            <div><strong>Patient:</strong> ${esc(pName)} &nbsp;|&nbsp; <code>${esc(patient.mrn || "—")}</code></div>
            <div style="margin-top:6px;"><strong>Outstanding Balance:</strong> <span style="color:#D14343;font-weight:700;font-size:16px;">${currency(outstanding)}</span></div>
          </div>

          <form data-payment-form class="admin-form" style="display:flex;flex-direction:column;gap:14px;">
            <label class="admin-field">
              <span>Payment Amount (₹) *</span>
              <input type="number" name="amount" required min="0.01" max="${outstanding}" step="0.01" value="${outstanding.toFixed(2)}" placeholder="Enter payment amount" />
              <small style="color:var(--muted);">Maximum payable: ${currency(outstanding)}</small>
            </label>

            <label class="admin-field">
              <span>Payment Method *</span>
              <select name="method" required>
                <option value="CASH">Cash</option>
                <option value="UPI">UPI</option>
                <option value="CARD">Card</option>
                <option value="BANK_TRANSFER">Bank Transfer</option>
                <option value="OTHER">Other</option>
              </select>
            </label>

            <label class="admin-field">
              <span>Reference / Transaction No.</span>
              <input type="text" name="referenceNumber" placeholder="UPI ref, card last 4, cheque no. etc." />
            </label>

            <div style="display:flex;justify-content:flex-end;gap:10px;margin-top:6px;">
              <button type="button" class="admin-button secondary" data-modal-close>Cancel</button>
              <button type="submit" class="admin-button primary" data-pay-submit-btn>Confirm Payment</button>
            </div>
          </form>
        </div>
      </div>
    </div>
  `;

  const close = () => { container.innerHTML = ""; };
  container.querySelectorAll("[data-modal-close]").forEach((b) => b.addEventListener("click", close));
  container.querySelector("[data-modal-backdrop]")?.addEventListener("click", (e) => { if (e.target === e.currentTarget) close(); });

  container.querySelector("[data-payment-form]")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const amount = parseFloat(form.get("amount"));
    const method = form.get("method");
    const referenceNumber = form.get("referenceNumber") || "";

    if (!amount || amount <= 0 || amount > outstanding) {
      showToast(`Payment amount must be between ₹0.01 and ${currency(outstanding)}`, "warning");
      return;
    }

    const submitBtn = container.querySelector("[data-pay-submit-btn]");
    if (submitBtn) { submitBtn.disabled = true; submitBtn.textContent = "Processing…"; }

    try {
      const res = await api.post(`/billing/invoices/${invoice._id}/payments`, {
        amount,
        method,
        referenceNumber,
      });

      const receipt = res.receipt;
      showToast(`Payment of ${currency(amount)} recorded. Receipt: ${receipt?.receiptNumber || "issued"}`, "success");
      close();
      onRefresh();
    } catch (err) {
      showToast(err.message, "error");
      if (submitBtn) { submitBtn.disabled = false; submitBtn.textContent = "Confirm Payment"; }
    }
  });
};
