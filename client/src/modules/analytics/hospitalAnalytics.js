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

export const fetchHospitalAnalytics = async (
  filters = { months: "6", startDate: "", endDate: "" }
) => {
  const params = new URLSearchParams();
  if (filters.months) params.set("months", filters.months);
  if (filters.startDate) params.set("startDate", filters.startDate);
  if (filters.endDate) params.set("endDate", filters.endDate);
  return api.get(`/analytics/hospital?${params.toString()}`);
};

export const renderHospitalAnalyticsDashboard = (
  data,
  user = {},
  filters = { months: "6", startDate: "", endDate: "" }
) => {
  const k = data?.kpis || {};
  const charts = data?.charts || {};
  const invSummary = data?.invoiceSummary || {};
  const hospital = data?.hospital || {};

  const statusRows = charts.appointmentStatusBreakdown || [];
  const workloadRows = charts.doctorWorkload || [];

  return `
    <section class="page-heading">
      <div>
        <h2>Hospital Administration Overview</h2>
        <p>Operational, clinical, and financial analytics for ${esc(hospital.name || "your assigned hospital")} (${esc(hospital.code || "Tenant")}).</p>
      </div>
      <form class="sa-filter-bar" data-hosp-analytics-filter>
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
        <span>Total Patients</span>
        <strong>${formatNumber(k.totalPatients)}</strong>
        <small class="sa-kpi-sub">Registered in hospital</small>
      </article>
      <article class="metric">
        <span>Total Appointments</span>
        <strong>${formatNumber(k.totalAppointments)}</strong>
        <small class="sa-kpi-sub">${formatNumber(k.appointmentsToday)} scheduled today (IST)</small>
      </article>
      <article class="metric" style="border-left:3px solid var(--success);">
        <span>Total Collected Revenue</span>
        <strong style="color:var(--success);">${formatCurrency(k.totalRevenue)}</strong>
        <small class="sa-kpi-sub">Net of refunds (${formatCurrency(k.refundTotals)} refunded)</small>
      </article>
      <article class="metric" style="border-left:3px solid var(--primary);">
        <span>Paid Invoices</span>
        <strong>${formatNumber(k.paidInvoices)}</strong>
        <small class="sa-kpi-sub">${formatNumber(k.pendingInvoices)} pending / partial</small>
      </article>
      <article class="metric" style="border-left:3px solid var(--warning);">
        <span>Outstanding Balance</span>
        <strong style="color:var(--warning);">${formatCurrency(k.outstandingBalance)}</strong>
        <small class="sa-kpi-sub">Issued & partially paid invoices</small>
      </article>
    </section>

    <section class="sa-notice-banner" role="note">
      <strong>Bed &amp; Ward Occupancy:</strong>
      <span>${esc(k.bedOccupancyNotice || "Bed and ward occupancy analytics are unavailable because no Bed, Ward, or Admission models exist in MEDCORE HMS.")}</span>
    </section>

    <section class="sa-charts-grid">
      <article class="data-panel">
        <div class="sa-panel-head">
          <h3>Monthly Patient Growth</h3>
          <span class="sa-panel-sub">New patient registrations per month</span>
        </div>
        ${renderTrendBarChart(charts.monthlyPatients || [], {
          labelKey: "month",
          valueKey: "count",
          color: "var(--primary)",
        })}
      </article>

      <article class="data-panel">
        <div class="sa-panel-head">
          <h3>Monthly Appointment Trends</h3>
          <span class="sa-panel-sub">Total scheduled vs completed consultations</span>
        </div>
        ${renderTrendBarChart(charts.monthlyAppointments || [], {
          labelKey: "month",
          valueKey: "total",
          secondaryKey: "completed",
          primaryLabel: "Total",
          secondaryLabel: "Completed",
          color: "var(--primary)",
          secondaryColor: "var(--success)",
        })}
      </article>

      <article class="data-panel">
        <div class="sa-panel-head">
          <h3>Monthly Revenue Trends</h3>
          <span class="sa-panel-sub">Collected payments net of refunds</span>
        </div>
        ${renderTrendBarChart(charts.monthlyRevenue || [], {
          labelKey: "month",
          valueKey: "net",
          color: "var(--success)",
          formatValue: formatCurrency,
        })}
      </article>

      <article class="data-panel">
        <div class="sa-panel-head">
          <h3>Department-wise Appointments</h3>
          <span class="sa-panel-sub">Appointment volume by department</span>
        </div>
        ${renderHorizontalBarChart(charts.departmentAppointments || [], {
          labelKey: "department",
          subLabelKey: "code",
          valueKey: "count",
          color: "var(--primary)",
          emptyText: "No department appointment data available for this timeframe.",
        })}
      </article>

      <article class="data-panel">
        <div class="sa-panel-head">
          <h3>Appointment Status Breakdown</h3>
          <span class="sa-panel-sub">Distribution across all hospital appointments</span>
        </div>
        ${renderHorizontalBarChart(statusRows, {
          labelKey: "status",
          subLabelKey: null,
          valueKey: "count",
          color: "var(--primary)",
          emptyText: "No appointments recorded yet.",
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
    </section>

    <section class="data-panel" style="margin-top:16px;">
      <div class="sa-panel-head">
        <div>
          <h3>Doctor Workload Statistics</h3>
          <span class="sa-panel-sub">Scheduled vs completed consultations per physician in selected range</span>
        </div>
      </div>
      ${
        workloadRows.length
          ? `<div class="table-scroll">
              <table class="data-table">
                <thead>
                  <tr>
                    <th>Doctor</th>
                    <th>Specialisation</th>
                    <th>Total Appointments</th>
                    <th>Completed</th>
                  </tr>
                </thead>
                <tbody>
                  ${workloadRows
                    .map(
                      (d) => `
                    <tr>
                      <td><strong>${esc(d.name)}</strong></td>
                      <td>${esc(d.specialisation)}</td>
                      <td>${formatNumber(d.total)}</td>
                      <td>${formatNumber(d.completed)}</td>
                    </tr>`
                    )
                    .join("")}
                </tbody>
              </table>
            </div>`
          : `<section class="admin-state"><h2>No doctor workload data</h2><p>No non-cancelled appointments fall within the selected timeframe.</p></section>`
      }
    </section>

    <section class="data-panel" style="margin-top:16px;">
      <div class="sa-panel-head">
        <div>
          <h3>Invoice Status Summary</h3>
          <span class="sa-panel-sub">Paid, pending, and outstanding invoice totals</span>
        </div>
      </div>
      ${
        (invSummary.byStatus || []).length
          ? `<div class="table-scroll">
              <table class="data-table">
                <thead>
                  <tr>
                    <th>Status</th>
                    <th>Count</th>
                    <th>Total Billed</th>
                    <th>Paid</th>
                    <th>Outstanding</th>
                  </tr>
                </thead>
                <tbody>
                  ${invSummary.byStatus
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
          : `<section class="admin-state"><h2>No invoices found</h2><p>Invoices created in this hospital will appear here.</p></section>`
      }
    </section>

    <div class="card-grid" style="margin-top:16px;">
      <article class="profile-card">
        <h3>Hospital Administrative Shortcuts</h3>
        <p style="color:var(--muted);font-size:13px;margin:0 0 16px;">Direct access to core administrative functions for this hospital tenant.</p>
        <div style="display:flex;flex-wrap:wrap;gap:10px;">
          <a href="/app/hospital" data-admin-link class="admin-button primary" style="text-decoration:none;display:inline-flex;align-items:center;">Hospital Profile</a>
          <a href="/app/departments" data-admin-link class="admin-button secondary" style="text-decoration:none;display:inline-flex;align-items:center;">Departments</a>
          <a href="/app/doctors" data-admin-link class="admin-button secondary" style="text-decoration:none;display:inline-flex;align-items:center;">Doctors</a>
          <a href="/app/staff" data-admin-link class="admin-button secondary" style="text-decoration:none;display:inline-flex;align-items:center;">Staff</a>
          <a href="/app/schedules" data-admin-link class="admin-button secondary" style="text-decoration:none;display:inline-flex;align-items:center;">Doctor Schedules</a>
        </div>
      </article>

      <article class="profile-card">
        <h3>Tenant Isolation &amp; Security Notice</h3>
        <p style="color:var(--muted);font-size:13px;margin:0 0 8px;">
          You are operating under Hospital Administrator scope. Data visibility is strictly confined to your registered hospital (<code>${esc(user.hospitalId || "Assigned tenant")}</code>).
        </p>
        <p style="color:var(--muted);font-size:13px;margin:0;">
          Platform-level actions such as creating Super Admin accounts or cross-tenant inspection are strictly rejected by backend security policies.
        </p>
      </article>
    </div>
  `;
};

export const bindHospitalAnalyticsDashboard = (onFilterChange) => {
  const form = document.querySelector("[data-hosp-analytics-filter]");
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
