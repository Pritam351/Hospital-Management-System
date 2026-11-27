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

export const renderSuperAdminDashboard = (data, filters = { months: "6", startDate: "", endDate: "" }) => {
  const k = data.kpis || {};
  const charts = data.charts || {};
  const hospitals = data.hospitalActivityOverview || [];

  return `
    <section class="page-heading">
      <div>
        <h2>Platform Command Center</h2>
        <p>Multi-hospital operational KPIs, clinical volume, and payment collections across MEDCORE HMS.</p>
      </div>
      <form class="sa-filter-bar" data-sa-dashboard-filter>
        <select name="months" aria-label="Timeframe">
          <option value="6" ${filters.months === "6" ? "selected" : ""}>Last 6 months</option>
          <option value="12" ${filters.months === "12" ? "selected" : ""}>Last 12 months</option>
          <option value="3" ${filters.months === "3" ? "selected" : ""}>Last 3 months</option>
        </select>
        <input type="date" name="startDate" value="${esc(filters.startDate)}" aria-label="Start date" title="Start date" />
        <input type="date" name="endDate" value="${esc(filters.endDate)}" aria-label="End date" title="End date" />
        <button type="submit" class="admin-button secondary">Apply</button>
      </form>
    </section>

    <section class="sa-kpi-grid">
      <article class="metric">
        <span>Total Hospitals</span>
        <strong>${formatNumber(k.totalHospitals)}</strong>
        <small class="sa-kpi-sub">${formatNumber(k.activeHospitals)} active</small>
      </article>
      <article class="metric">
        <span>Active Hospitals</span>
        <strong style="color:var(--success);">${formatNumber(k.activeHospitals)}</strong>
        <small class="sa-kpi-sub">${formatNumber((k.totalHospitals || 0) - (k.activeHospitals || 0))} inactive / pending</small>
      </article>
      <article class="metric">
        <span>Total Users</span>
        <strong>${formatNumber(k.totalUsers)}</strong>
        <small class="sa-kpi-sub">All platform accounts</small>
      </article>
      <article class="metric">
        <span>Total Doctors</span>
        <strong>${formatNumber(k.totalDoctors)}</strong>
        <small class="sa-kpi-sub">Registered physicians</small>
      </article>
      <article class="metric">
        <span>Total Staff</span>
        <strong>${formatNumber(k.totalStaff)}</strong>
        <small class="sa-kpi-sub">Admin, Nursing & Support</small>
      </article>
      <article class="metric">
        <span>Total Patients</span>
        <strong>${formatNumber(k.totalPatients)}</strong>
        <small class="sa-kpi-sub">Across all hospitals</small>
      </article>
      <article class="metric">
        <span>Appointments Today</span>
        <strong>${formatNumber(k.appointmentsToday)}</strong>
        <small class="sa-kpi-sub">IST calendar day</small>
      </article>
      <article class="metric">
        <span>Monthly Appointments</span>
        <strong>${formatNumber(k.monthlyAppointments)}</strong>
        <small class="sa-kpi-sub">Current month</small>
      </article>
      <article class="metric" style="border-left:3px solid var(--success);">
        <span>Monthly Collected Revenue</span>
        <strong style="color:var(--success);">${formatCurrency(k.monthlyCollectedRevenue)}</strong>
        <small class="sa-kpi-sub">Actual payments net of refunds</small>
      </article>
      <article class="metric" style="border-left:3px solid var(--warning);">
        <span>Outstanding Balances</span>
        <strong style="color:var(--warning);">${formatCurrency(k.outstandingInvoiceBalances)}</strong>
        <small class="sa-kpi-sub">Unpaid & partially paid invoices</small>
      </article>
    </section>

    <section class="sa-notice-banner" role="note">
      <strong>Expense Tracking Unavailable:</strong>
      <span>${esc(k.expenseNotice || "Expense tracking is not available because no expense ledger exists in MEDCORE HMS.")}</span>
    </section>

    <section class="sa-charts-grid">
      <article class="data-panel">
        <div class="sa-panel-head">
          <h3>Monthly Patient Registrations</h3>
          <span class="sa-panel-sub">New patients onboarded per month</span>
        </div>
        ${renderTrendBarChart(charts.monthlyPatients, {
          labelKey: "month",
          valueKey: "count",
          color: "var(--primary)",
        })}
      </article>

      <article class="data-panel">
        <div class="sa-panel-head">
          <h3>Monthly Appointments</h3>
          <span class="sa-panel-sub">Scheduled vs completed consultations</span>
        </div>
        ${renderTrendBarChart(charts.monthlyAppointments, {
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
          <h3>Monthly Revenue & Collections</h3>
          <span class="sa-panel-sub">Recorded payments net of refunds</span>
        </div>
        ${renderTrendBarChart(charts.monthlyRevenue, {
          labelKey: "month",
          valueKey: "net",
          color: "var(--success)",
          formatValue: formatCurrency,
        })}
      </article>

      <article class="data-panel">
        <div class="sa-panel-head">
          <h3>Department-wise Appointments</h3>
          <span class="sa-panel-sub">Volume by clinical department</span>
        </div>
        ${renderHorizontalBarChart(charts.departmentAppointments, {
          labelKey: "department",
          subLabelKey: "code",
          valueKey: "count",
          color: "var(--primary)",
          emptyText: "No department appointment data available.",
        })}
      </article>

      <article class="data-panel">
        <div class="sa-panel-head">
          <h3>Hospital-wise Revenue Comparison</h3>
          <span class="sa-panel-sub">Collected payments per hospital</span>
        </div>
        ${renderHorizontalBarChart(charts.hospitalRevenueComparison, {
          labelKey: "name",
          subLabelKey: "code",
          valueKey: "collectedRevenue",
          color: "var(--success)",
          formatValue: formatCurrency,
        })}
      </article>

      <article class="data-panel">
        <div class="sa-panel-head">
          <h3>Hospital-wise Patient Comparison</h3>
          <span class="sa-panel-sub">Registered patients per hospital</span>
        </div>
        ${renderHorizontalBarChart(charts.hospitalPatientComparison, {
          labelKey: "name",
          subLabelKey: "code",
          valueKey: "patientCount",
          color: "var(--primary)",
        })}
      </article>
    </section>

    <section class="data-panel" style="margin-top:16px;">
      <div class="sa-panel-head">
        <div>
          <h3>Hospital Activity Overview</h3>
          <span class="sa-panel-sub">Click any hospital to open its detailed command view</span>
        </div>
        <a href="/app/hospitals" data-admin-link class="admin-button secondary" style="display:inline-flex;align-items:center;text-decoration:none;">Manage Hospitals</a>
      </div>
      ${
        hospitals.length
          ? `<div class="table-scroll">
              <table class="data-table">
                <thead>
                  <tr>
                    <th>Hospital</th>
                    <th>Status</th>
                    <th>Doctors</th>
                    <th>Staff</th>
                    <th>Patients</th>
                    <th>Appointments</th>
                    <th>Collected Revenue</th>
                    <th>Outstanding</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  ${hospitals
                    .map(
                      (h) => `
                    <tr>
                      <td><strong>${esc(h.name)}</strong><br><small style="color:var(--muted);">${esc(h.code)}</small></td>
                      <td>${statusBadge(h.status)} ${statusBadge(h.isActive ? "ACTIVE" : "INACTIVE")}</td>
                      <td>${formatNumber(h.doctorCount)}</td>
                      <td>${formatNumber(h.staffCount)}</td>
                      <td>${formatNumber(h.patientCount)}</td>
                      <td>${formatNumber(h.appointmentCount)}</td>
                      <td style="color:var(--success);font-weight:600;">${formatCurrency(h.collectedRevenue)}</td>
                      <td style="color:var(--warning);font-weight:600;">${formatCurrency(h.outstandingBalance)}</td>
                      <td><a href="/app/hospitals/${esc(h.hospitalId)}" data-admin-link class="admin-button secondary" style="display:inline-flex;align-items:center;height:32px;padding:0 10px;text-decoration:none;font-size:12px;">Inspect</a></td>
                    </tr>`
                    )
                    .join("")}
                </tbody>
              </table>
            </div>`
          : `<section class="admin-state"><h2>No hospitals onboarded</h2><p>Create a hospital in the Hospitals section to begin tracking platform activity.</p></section>`
      }
    </section>
  `;
};

export const bindSuperAdminDashboard = (onFilterChange) => {
  const form = document.querySelector("[data-sa-dashboard-filter]");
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

export const fetchPlatformAnalytics = async (filters = { months: "6", startDate: "", endDate: "" }) => {
  const params = new URLSearchParams();
  if (filters.months) params.set("months", filters.months);
  if (filters.startDate) params.set("startDate", filters.startDate);
  if (filters.endDate) params.set("endDate", filters.endDate);
  return api.get(`/analytics/platform?${params.toString()}`);
};
