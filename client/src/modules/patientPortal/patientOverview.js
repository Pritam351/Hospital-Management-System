/**
 * Patient Portal — Overview (Dashboard)
 *
 * Shows KPI summary cards and recent activity using verified endpoints only.
 * All patient data is derived from server-side identity — never from client IDs.
 */

const esc = (value = "") =>
  String(value ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

const fmt = (dateStr) => {
  if (!dateStr) return "—";
  try {
    return new Date(dateStr).toLocaleDateString("en-IN", {
      day: "2-digit", month: "short", year: "numeric",
    });
  } catch { return String(dateStr); }
};

const fmtDateTime = (dateStr) => {
  if (!dateStr) return "—";
  try {
    return new Date(dateStr).toLocaleString("en-IN", {
      day: "2-digit", month: "short", year: "numeric",
      hour: "2-digit", minute: "2-digit",
    });
  } catch { return String(dateStr); }
};

const statusBadge = (status) =>
  `<span class="badge badge-${String(status || "").toLowerCase()}">${esc(status || "—")}</span>`;

export const renderPatientOverview = (user, appointments, records, prescriptions, invoices) => {
  const upcoming = appointments.filter((a) =>
    ["PENDING", "CONFIRMED", "CHECKED_IN"].includes(a.status)
  );
  const signedRecords = records.filter((r) => r.status === "SIGNED");
  const activeRx = prescriptions.filter((p) =>
    ["SIGNED", "ACTIVE", "PARTIALLY_DISPENSED"].includes(p.status)
  );
  const unpaidInvoices = invoices.filter((i) =>
    ["ISSUED", "PARTIALLY_PAID", "OVERDUE"].includes(i.status)
  );

  const appointmentRows = upcoming
    .slice(0, 5)
    .map((a) => {
      const doctorName = a.doctorId?.userId?.name || "—";
      const specialty = a.doctorId?.specialisation || "—";
      return `
        <tr>
          <td>${fmtDateTime(a.startAt)}</td>
          <td>${esc(doctorName)}</td>
          <td>${esc(specialty)}</td>
          <td>${statusBadge(a.status)}</td>
        </tr>`;
    })
    .join("");

  return `
    <section class="page-heading">
      <div>
        <h2>Welcome, ${esc(user.name || "Patient")}</h2>
        <p>Your health summary at a glance.</p>
      </div>
    </section>

    <section class="metric-grid">
      <article class="metric">
        <span>Upcoming Appointments</span>
        <strong>${upcoming.length}</strong>
      </article>
      <article class="metric">
        <span>Signed Medical Records</span>
        <strong>${signedRecords.length}</strong>
      </article>
      <article class="metric">
        <span>Active Prescriptions</span>
        <strong>${activeRx.length}</strong>
      </article>
      <article class="metric">
        <span>Unpaid Invoices</span>
        <strong>${unpaidInvoices.length}</strong>
      </article>
    </section>

    ${
      upcoming.length > 0
        ? `
      <section class="data-panel">
        <h3 class="panel-title">Upcoming Appointments</h3>
        <div style="overflow-x:auto">
          <table class="data-table">
            <thead>
              <tr>
                <th>Date &amp; Time</th>
                <th>Doctor</th>
                <th>Specialisation</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>${appointmentRows}</tbody>
          </table>
        </div>
        <p><a href="/patient/appointments" data-patient-link class="admin-button secondary" style="margin-top:1rem;display:inline-block">View all appointments →</a></p>
      </section>`
        : `
      <section class="admin-note">
        <h3>No upcoming appointments</h3>
        <p>You have no pending or confirmed appointments scheduled.</p>
      </section>`
    }`;
};
