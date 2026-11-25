/**
 * Patient Portal — Bills, Invoices & Payment Receipts
 *
 * Shows invoices and payment receipts belonging to the authenticated patient.
 * No payment mutation is performed from the frontend.
 */

const esc = (value = "") =>
  String(value ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

const fmt = (dateStr) => {
  if (!dateStr) return "—";
  try { return new Date(dateStr).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }); }
  catch { return String(dateStr); }
};

const fmtDateTime = (dateStr) => {
  if (!dateStr) return "—";
  try { return new Date(dateStr).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" }); }
  catch { return String(dateStr); }
};

const statusBadge = (status) =>
  `<span class="badge badge-${String(status || "").toLowerCase()}">${esc(status || "—")}</span>`;

const currency = (amount) =>
  typeof amount === "number" ? `₹${amount.toFixed(2)}` : "—";

export const renderPatientBilling = (invoices = [], receipts = []) => {
  const invoiceSection = !invoices.length
    ? `
      <section class="admin-state state-empty">
        <h2>No invoices</h2>
        <p>Your invoices will appear here when raised by the hospital.</p>
      </section>`
    : `
      <section class="data-panel">
        <h3 style="margin:0 0 12px;font-size:15px;">Invoices</h3>
        <div style="overflow-x:auto">
          <table class="data-table">
            <thead>
              <tr>
                <th>Invoice No.</th>
                <th>Date</th>
                <th>Total</th>
                <th>Paid</th>
                <th>Outstanding</th>
                <th>Status</th>
                <th>Due Date</th>
              </tr>
            </thead>
            <tbody>
              ${invoices.map((inv) => `
                <tr>
                  <td><code>${esc(inv.invoiceNumber || "—")}</code></td>
                  <td>${fmt(inv.createdAt)}</td>
                  <td>${currency(inv.total)}</td>
                  <td>${currency(inv.paidAmount)}</td>
                  <td>${currency(inv.outstandingBalance)}</td>
                  <td>${statusBadge(inv.status)}</td>
                  <td>${inv.dueDate ? fmt(inv.dueDate) : "—"}</td>
                </tr>`).join("")}
            </tbody>
          </table>
        </div>
        <p class="admin-note" style="margin-top:1rem">Payments are processed at the hospital reception desk.</p>
      </section>`;

  const receiptsSection = `
    <section class="data-panel" style="margin-top:20px;">
      <h3 style="margin:0 0 12px;font-size:15px;">Payment Receipts</h3>
      ${!receipts.length
        ? `<p style="color:var(--muted);font-size:13px;margin:0;">No payment receipts issued yet.</p>`
        : `
          <div style="overflow-x:auto">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Receipt No.</th>
                  <th>Invoice No.</th>
                  <th>Payment Date</th>
                  <th>Method</th>
                  <th>Amount</th>
                  <th style="text-align:right;">Action</th>
                </tr>
              </thead>
              <tbody>
                ${receipts.map((rct) => {
                  const invNum = rct.invoiceId?.invoiceNumber || "—";
                  const payDate = rct.paymentId?.createdAt || rct.createdAt;
                  const method = rct.method || rct.paymentId?.method || "—";
                  return `
                    <tr>
                      <td><code>${esc(rct.receiptNumber || "—")}</code></td>
                      <td><code>${esc(invNum)}</code></td>
                      <td>${fmtDateTime(payDate)}</td>
                      <td>${esc(method)}</td>
                      <td><strong>${currency(rct.amount)}</strong></td>
                      <td style="text-align:right;">
                        <button type="button" class="admin-action-btn" data-open-receipt="${esc(rct._id)}">View Receipt</button>
                      </td>
                    </tr>`;
                }).join("")}
              </tbody>
            </table>
          </div>`
      }
    </section>
    <div data-patient-receipt-modal></div>`;

  return `
    <section class="page-heading">
      <div>
        <h2>Bills &amp; Invoices</h2>
        <p>Your hospital billing history and payment receipts.</p>
      </div>
    </section>
    ${invoiceSection}
    ${receiptsSection}`;
};

export const bindPatientBilling = (receipts = []) => {
  const modalContainer = document.querySelector("[data-patient-receipt-modal]");
  if (!modalContainer) return;

  document.querySelectorAll("[data-open-receipt]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const id = btn.getAttribute("data-open-receipt");
      const rct = receipts.find((r) => String(r._id) === String(id));
      if (!rct) return;

      const invNum = rct.invoiceId?.invoiceNumber || "—";
      const payDate = rct.paymentId?.createdAt || rct.createdAt;
      const method = rct.method || rct.paymentId?.method || "—";
      const ref = rct.paymentId?.referenceNumber || "";

      modalContainer.innerHTML = `
        <div class="modal-backdrop" data-modal-backdrop>
          <div class="modal-card" style="max-width:480px;width:95vw;">
            <div style="padding:16px 20px;border-bottom:1px solid var(--border);display:flex;justify-content:space-between;align-items:center;background:var(--secondary-surface,#F0F4F6);">
              <div>
                <span style="font-size:11px;font-weight:700;letter-spacing:0.05em;color:var(--primary);text-transform:uppercase;">Payment Receipt</span>
                <h3 style="margin:2px 0 0;font-size:16px;"><code>${esc(rct.receiptNumber)}</code></h3>
              </div>
              <button type="button" class="admin-button secondary" data-modal-close style="padding:4px 10px;font-size:13px;">✕ Close</button>
            </div>
            <div style="padding:20px;display:grid;gap:10px;font-size:13px;">
              <div style="display:flex;justify-content:space-between;border-bottom:1px solid var(--border);padding-bottom:8px;">
                <span style="color:var(--muted);">Receipt Number</span>
                <strong><code>${esc(rct.receiptNumber)}</code></strong>
              </div>
              <div style="display:flex;justify-content:space-between;border-bottom:1px solid var(--border);padding-bottom:8px;">
                <span style="color:var(--muted);">Invoice Number</span>
                <strong><code>${esc(invNum)}</code></strong>
              </div>
              <div style="display:flex;justify-content:space-between;border-bottom:1px solid var(--border);padding-bottom:8px;">
                <span style="color:var(--muted);">Payment Date</span>
                <strong>${fmtDateTime(payDate)}</strong>
              </div>
              <div style="display:flex;justify-content:space-between;border-bottom:1px solid var(--border);padding-bottom:8px;">
                <span style="color:var(--muted);">Payment Method</span>
                <strong>${esc(method)}</strong>
              </div>
              ${ref ? `
                <div style="display:flex;justify-content:space-between;border-bottom:1px solid var(--border);padding-bottom:8px;">
                  <span style="color:var(--muted);">Reference No.</span>
                  <strong>${esc(ref)}</strong>
                </div>` : ""}
              <div style="display:flex;justify-content:space-between;padding-top:4px;font-size:15px;">
                <span><strong>Amount Paid</strong></span>
                <strong style="color:var(--success);">${currency(rct.amount)}</strong>
              </div>
            </div>
          </div>
        </div>`;

      const close = () => { modalContainer.innerHTML = ""; };
      modalContainer.querySelectorAll("[data-modal-close]").forEach((b) => b.addEventListener("click", close));
      modalContainer.querySelector("[data-modal-backdrop]")?.addEventListener("click", (e) => {
        if (e.target === e.currentTarget) close();
      });
    });
  });
};
