import { api } from "../../core/api/apiClient.js";
import { statusBadge } from "../../components/common/Table.js";
import { showToast } from "../../components/common/Toast.js";
import {
  esc,
  formatCurrency,
  formatNumber,
  renderTrendBarChart,
  renderHorizontalBarChart,
} from "../superAdmin/charts.js";

export const fetchAccountantAnalytics = async (
  filters = { months: "6", startDate: "", endDate: "" }
) => {
  const params = new URLSearchParams();
  if (filters.months) params.set("months", filters.months);
  if (filters.startDate) params.set("startDate", filters.startDate);
  if (filters.endDate) params.set("endDate", filters.endDate);
  return api.get(`/analytics/accountant?${params.toString()}`);
};

export const renderAccountantAnalyticsDashboard = (
  data,
  filters = { months: "6", startDate: "", endDate: "" }
) => {
  const summary = data?.summary || {};
  const charts = data?.charts || {};

  return `
    <section class="page-heading">
      <div>
        <h2>Financial Analytics</h2>
        <p>Hospital billing totals, net payment collections, refund tracking, and invoice trends.</p>
      </div>
      <form class="sa-filter-bar" data-acc-analytics-filter>
        <select name="months" aria-label="Timeframe">
          <option value="3" ${filters.months === "3" ? "selected" : ""}>Last 3 months</option>
          <option value="6" ${!filters.months || filters.months === "6" ? "selected" : ""}>Last 6 months</option>
          <option value="12" ${filters.months === "12" ? "selected" : ""}>Last 12 months</option>
        </select>
        <input type="date" name="startDate" value="${esc(filters.startDate || "")}" aria-label="Start date" />
        <input type="date" name="endDate" value="${esc(filters.endDate || "")}" aria-label="End date" />
        <button type="submit" class="admin-button secondary">Apply</button>
      </form>
    </section>

    <section class="sa-kpi-grid">
      <article class="metric">
        <span>Total Billed Amount</span>
        <strong>${formatCurrency(summary.totalBilledAmount)}</strong>
        <small class="sa-kpi-sub">${formatNumber(summary.invoiceCount)} non-cancelled invoices</small>
      </article>
      <article class="metric" style="border-left:3px solid var(--success);">
        <span>Total Collected Revenue (Net)</span>
        <strong style="color:var(--success);">${formatCurrency(summary.totalCollectedRevenue)}</strong>
        <small class="sa-kpi-sub">${formatNumber(summary.paymentCount)} recorded payments</small>
      </article>
      <article class="metric" style="border-left:3px solid var(--warning);">
        <span>Outstanding Balances</span>
        <strong style="color:var(--warning);">${formatCurrency(summary.outstandingBalances)}</strong>
        <small class="sa-kpi-sub">Issued &amp; partially paid invoices</small>
      </article>
      <article class="metric" style="border-left:3px solid var(--error);">
        <span>Refund Totals</span>
        <strong style="color:var(--error);">${formatCurrency(summary.refundTotals)}</strong>
        <small class="sa-kpi-sub">Gross collected: ${formatCurrency(summary.totalGrossCollected)}</small>
      </article>
    </section>

    <section class="sa-notice-banner" role="note">
      <strong>Department-wise Revenue Attribution:</strong>
      <span>${esc(summary.departmentRevenueNotice || "Department-wise revenue attribution is unavailable because Invoice and BillingService records do not store a single departmentId.")}</span>
    </section>

    <section class="sa-charts-grid">
      <article class="data-panel">
        <div class="sa-panel-head">
          <h3>Monthly Revenue Trends</h3>
          <span class="sa-panel-sub">Net collected payments per month</span>
        </div>
        ${renderTrendBarChart(charts.monthlyRevenueTrend || [], {
          labelKey: "month",
          valueKey: "net",
          color: "var(--success)",
          formatValue: formatCurrency,
        })}
      </article>

      <article class="data-panel">
        <div class="sa-panel-head">
          <h3>Monthly Invoice Trends</h3>
          <span class="sa-panel-sub">Billed amount across non-cancelled invoices</span>
        </div>
        ${renderTrendBarChart(charts.monthlyInvoiceTrend || [], {
          labelKey: "month",
          valueKey: "billedAmount",
          color: "var(--primary)",
          formatValue: formatCurrency,
        })}
      </article>

      <article class="data-panel">
        <div class="sa-panel-head">
          <h3>Payment Method Breakdown</h3>
          <span class="sa-panel-sub">Net collections by payment channel</span>
        </div>
        ${renderHorizontalBarChart(charts.paymentMethodBreakdown || [], {
          labelKey: "method",
          subLabelKey: null,
          valueKey: "netAmount",
          color: "var(--success)",
          formatValue: formatCurrency,
          emptyText: "No payments recorded yet.",
        })}
      </article>

      <article class="data-panel">
        <div class="sa-panel-head">
          <h3>Payment Status Breakdown</h3>
          <span class="sa-panel-sub">Completed vs refunded payment counts</span>
        </div>
        ${renderHorizontalBarChart(charts.paymentStatusBreakdown || [], {
          labelKey: "status",
          subLabelKey: null,
          valueKey: "count",
          color: "var(--primary)",
          emptyText: "No payments recorded yet.",
        })}
      </article>
    </section>

    <section class="data-panel" style="margin-top:16px;">
      <div class="sa-panel-head">
        <div>
          <h3>Invoice Status Breakdown</h3>
          <span class="sa-panel-sub">Counts and monetary totals by invoice lifecycle status</span>
        </div>
      </div>
      ${
        (charts.invoiceStatusBreakdown || []).length
          ? `<div class="table-scroll">
              <table class="data-table">
                <thead>
                  <tr>
                    <th>Status</th>
                    <th>Invoices</th>
                    <th>Total Billed</th>
                    <th>Paid Amount</th>
                    <th>Outstanding</th>
                  </tr>
                </thead>
                <tbody>
                  ${charts.invoiceStatusBreakdown
                    .map(
                      (r) => `
                    <tr>
                      <td>${statusBadge(r.status)}</td>
                      <td>${formatNumber(r.count)}</td>
                      <td>${formatCurrency(r.totalAmount)}</td>
                      <td style="color:var(--success);">${formatCurrency(r.paidAmount)}</td>
                      <td style="color:var(--warning);">${formatCurrency(r.outstandingBalance)}</td>
                    </tr>`
                    )
                    .join("")}
                </tbody>
              </table>
            </div>`
          : `<section class="admin-state"><h2>No invoice records</h2><p>No invoices have been created in this hospital yet.</p></section>`
      }
    </section>
  `;
};

export const bindAccountantAnalyticsDashboard = (onFilterChange) => {
  const form = document.querySelector("[data-acc-analytics-filter]");
  form?.addEventListener("submit", (event) => {
    event.preventDefault();
    const fd = new FormData(form);
    const months = fd.get("months") || "6";
    const startDate = fd.get("startDate") || "";
    const endDate = fd.get("endDate") || "";
    if (startDate && endDate && startDate >= endDate) {
      showToast("Start date must be earlier than end date.", "error");
      return;
    }
    onFilterChange({ months, startDate, endDate });
  });
};
