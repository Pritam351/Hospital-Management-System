import { api } from "../../core/api/apiClient.js";
import { statusBadge } from "../../components/common/Table.js";
import { showToast } from "../../components/common/Toast.js";
import {
  esc,
  formatCurrency,
  formatNumber,
  renderTrendBarChart,
  renderHorizontalBarChart,
} from "./charts.js";

export const renderFinancialOverview = (data, hospitalsList = [], filters = {}) => {
  const summary = data.summary || {};
  const hospitals = data.hospitalCollections || [];
  const methods = data.paymentMethodBreakdown || [];
  const trend = data.monthlyCollectionsTrend || [];

  return `
    <section class="page-heading">
      <div>
        <h2>Platform Financial Overview</h2>
        <p>Verified payment collections, outstanding invoice balances, and refund totals across hospitals.</p>
      </div>
      <form class="sa-filter-bar" data-sa-fin-filter>
        <select name="hospitalId" aria-label="Filter by hospital">
          <option value="">All Hospitals</option>
          ${hospitalsList
            .map(
              (h) =>
                `<option value="${esc(h._id)}" ${filters.hospitalId === String(h._id) ? "selected" : ""}>${esc(h.name)} (${esc(h.code)})</option>`
            )
            .join("")}
        </select>
        <select name="months" aria-label="Timeframe">
          <option value="6" ${filters.months === "6" || !filters.months ? "selected" : ""}>Last 6 months</option>
          <option value="12" ${filters.months === "12" ? "selected" : ""}>Last 12 months</option>
        </select>
        <button type="submit" class="admin-button secondary">Apply</button>
      </form>
    </section>

    <section class="metric-grid">
      <article class="metric" style="border-left:3px solid var(--success);">
        <span>Total Collected Revenue (Net)</span>
        <strong style="color:var(--success);">${formatCurrency(summary.totalCollectedRevenue)}</strong>
        <small class="sa-kpi-sub">${formatNumber(summary.paymentCount)} recorded payments</small>
      </article>
      <article class="metric">
        <span>Monthly Collections</span>
        <strong style="color:var(--primary);">${formatCurrency(summary.monthlyCollections)}</strong>
        <small class="sa-kpi-sub">Current IST month net</small>
      </article>
      <article class="metric" style="border-left:3px solid var(--warning);">
        <span>Outstanding Balances</span>
        <strong style="color:var(--warning);">${formatCurrency(summary.outstandingBalances)}</strong>
        <small class="sa-kpi-sub">Issued & partially paid invoices</small>
      </article>
      <article class="metric" style="border-left:3px solid var(--error);">
        <span>Refund Totals</span>
        <strong style="color:var(--error);">${formatCurrency(summary.refundTotals)}</strong>
        <small class="sa-kpi-sub">Gross collected: ${formatCurrency(summary.totalGrossCollected)}</small>
      </article>
    </section>

    <section class="sa-notice-banner" role="note">
      <strong>Revenue & Expense Policy:</strong>
      <span>Revenue reflects actual recorded payments net of refunds. Cancelled and unpaid invoices are excluded. ${esc(summary.expenseNotice || "Expense tracking is not available.")}</span>
    </section>

    <section class="sa-charts-grid">
      <article class="data-panel">
        <div class="sa-panel-head">
          <h3>Monthly Collections Trend</h3>
          <span class="sa-panel-sub">Net collected revenue per month</span>
        </div>
        ${renderTrendBarChart(trend, {
          labelKey: "month",
          valueKey: "net",
          color: "var(--success)",
          formatValue: formatCurrency,
        })}
      </article>

      <article class="data-panel">
        <div class="sa-panel-head">
          <h3>Payment Method Breakdown</h3>
          <span class="sa-panel-sub">Net collections by payment channel</span>
        </div>
        ${renderHorizontalBarChart(methods, {
          labelKey: "method",
          subLabelKey: null,
          valueKey: "netAmount",
          color: "var(--primary)",
          formatValue: formatCurrency,
          emptyText: "No payments recorded yet.",
        })}
      </article>
    </section>

    <section class="data-panel" style="margin-top:16px;">
      <div class="sa-panel-head">
        <div>
          <h3>Hospital-wise Collections</h3>
          <span class="sa-panel-sub">Gross payments, refunds, net revenue, and open invoice balances</span>
        </div>
      </div>
      ${
        hospitals.length
          ? `<div class="table-scroll">
              <table class="data-table">
                <thead>
                  <tr>
                    <th>Hospital</th>
                    <th>Status</th>
                    <th>Payments</th>
                    <th>Gross Collected</th>
                    <th>Refunds</th>
                    <th>Net Collected</th>
                    <th>Outstanding</th>
                    <th>Open Invoices</th>
                  </tr>
                </thead>
                <tbody>
                  ${hospitals
                    .map(
                      (h) => `
                    <tr>
                      <td><a href="/app/hospitals/${esc(h.hospitalId)}" data-admin-link><strong>${esc(h.name)}</strong></a><br><small style="color:var(--muted);">${esc(h.code)}</small></td>
                      <td>${statusBadge(h.status)}</td>
                      <td>${formatNumber(h.paymentCount)}</td>
                      <td>${formatCurrency(h.grossCollected)}</td>
                      <td style="color:var(--error);">${formatCurrency(h.refundedAmount)}</td>
                      <td style="color:var(--success);font-weight:600;">${formatCurrency(h.netCollected)}</td>
                      <td style="color:var(--warning);font-weight:600;">${formatCurrency(h.outstandingBalance)}</td>
                      <td>${formatNumber(h.openInvoiceCount)}</td>
                    </tr>`
                    )
                    .join("")}
                </tbody>
              </table>
            </div>`
          : `<section class="admin-state"><h2>No financial records</h2><p>No hospital payment or invoice records match this filter.</p></section>`
      }
    </section>
  `;
};

export const bindFinancialOverview = (onFilterChange) => {
  const form = document.querySelector("[data-sa-fin-filter]");
  form?.addEventListener("submit", (event) => {
    event.preventDefault();
    const fd = new FormData(form);
    onFilterChange({
      hospitalId: fd.get("hospitalId") || "",
      months: fd.get("months") || "6",
    });
  });
};

export const fetchFinancialOverview = async (filters = {}) => {
  const params = new URLSearchParams();
  if (filters.hospitalId) params.set("hospitalId", filters.hospitalId);
  if (filters.months) params.set("months", filters.months);
  try {
    return await api.get(`/analytics/financial?${params.toString()}`);
  } catch (err) {
    showToast(err.message, "error");
    throw err;
  }
};
