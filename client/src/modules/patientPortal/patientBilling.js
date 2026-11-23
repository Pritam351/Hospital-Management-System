/**
 * Patient Portal — Bills & Invoices
 *
 * Shows invoices belonging to the authenticated patient.
 * No payment mutation is performed from the frontend.
 */

const esc = (value = "") =>
  String(value ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

const fmt = (dateStr) => {
  if (!dateStr) return "—";
  try { return new Date(dateStr).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }); }
  catch { return String(dateStr); }
};

const statusBadge = (status) =>
  `<span class="badge badge-${String(status || "").toLowerCase()}">${esc(status || "—")}</span>`;

const currency = (amount) =>
  typeof amount === "number" ? `₹${amount.toFixed(2)}` : "—";

export const renderPatientBilling = (invoices) => {
  if (!invoices.length) {
    return `
      <section class="page-heading"><div><h2>Bills &amp; Invoices</h2><p>Your billing history.</p></div></section>
      <section class="admin-state state-empty">
        <h2>No invoices</h2>
        <p>Your invoices will appear here when raised by the hospital.</p>
      </section>`;
  }

  const rows = invoices
    .map((inv) => `
      <tr>
        <td>${esc(inv.invoiceNumber || "—")}</td>
        <td>${fmt(inv.createdAt)}</td>
        <td>${currency(inv.total)}</td>
        <td>${currency(inv.paidAmount)}</td>
        <td>${currency(inv.outstandingBalance)}</td>
        <td>${statusBadge(inv.status)}</td>
        ${inv.dueDate ? `<td>${fmt(inv.dueDate)}</td>` : "<td>—</td>"}
      </tr>`)
    .join("");

  return `
    <section class="page-heading">
      <div>
        <h2>Bills &amp; Invoices</h2>
        <p>Your hospital billing history. Contact reception to make a payment.</p>
      </div>
    </section>
    <section class="data-panel">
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
          <tbody>${rows}</tbody>
        </table>
      </div>
      <p class="admin-note" style="margin-top:1rem">Payments are processed at the hospital reception desk.</p>
    </section>`;
};
