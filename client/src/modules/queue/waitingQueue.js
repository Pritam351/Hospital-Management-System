import { api } from "../../core/api/apiClient.js";
import { showToast } from "../../components/common/Toast.js";
import { statusBadge } from "../../components/common/Table.js";

const esc = (val = "") => String(val ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

export const renderWaitingQueueView = (todayAppointments = [], role = "RECEPTIONIST") => {
  const waiting = todayAppointments.filter((a) => a.status === "CHECKED_IN");
  const inProgress = todayAppointments.filter((a) => a.status === "IN_PROGRESS");
  const completed = todayAppointments.filter((a) => a.status === "COMPLETED");
  const upcoming = todayAppointments.filter((a) => ["CONFIRMED", "PENDING"].includes(a.status));

  const todayStr = new Date().toLocaleDateString("en-US", { weekday: "long", year: "numeric", month: "long", day: "numeric" });

  return `
    <section class="page-heading">
      <div>
        <h2>Waiting Queue & Daily Reception Workflow</h2>
        <p>Real-time queue monitoring, patient arrivals and consultation tracking for <strong>${todayStr}</strong>.</p>
      </div>
      <button class="admin-button secondary" data-refresh-queue-btn>↻ Refresh Queue</button>
    </section>

    <!-- Operational KPI Metrics -->
    <div class="metric-grid">
      <article class="metric">
        <span>Today's Appointments</span>
        <strong>${todayAppointments.length}</strong>
      </article>
      <article class="metric" style="border-left:3px solid var(--warning);">
        <span style="color:var(--warning);font-weight:600;">Waiting in Lobby</span>
        <strong style="color:var(--warning);">${waiting.length}</strong>
      </article>
      <article class="metric" style="border-left:3px solid var(--primary);">
        <span style="color:var(--primary);font-weight:600;">In Consultation</span>
        <strong style="color:var(--primary);">${inProgress.length}</strong>
      </article>
      <article class="metric" style="border-left:3px solid var(--success);">
        <span style="color:var(--success);font-weight:600;">Visits Completed</span>
        <strong style="color:var(--success);">${completed.length}</strong>
      </article>
    </div>

    <!-- Active Waiting Queue -->
    <section class="data-panel" style="margin-bottom:24px;">
      <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:14px;">
        <h3 style="margin:0;font-size:16px;">
          Active Waiting Queue <span class="admin-badge-count" style="background:var(--warning);color:#fff;">${waiting.length}</span>
        </h3>
        <small style="color:var(--muted);">Patients checked in and waiting for consultation</small>
      </div>

      ${waiting.length ? `
        <div class="table-scroll">
          <table class="data-table">
            <thead>
              <tr>
                <th style="width:60px;">Queue #</th>
                <th>Patient Name</th>
                <th>MRN</th>
                <th>Assigned Doctor</th>
                <th>Scheduled Slot</th>
                <th>Status</th>
                <th style="text-align:right">Actions</th>
              </tr>
            </thead>
            <tbody>
              ${waiting.map((appt, idx) => {
                const patientName = appt.patientId ? `${appt.patientId.firstName} ${appt.patientId.lastName || ""}`.trim() : "Patient";
                const doctorName = appt.doctorId?.userId?.name ? `Dr. ${appt.doctorId.userId.name}` : "Doctor";
                const spec = appt.doctorId?.specialisation || "—";
                const timeStr = new Date(appt.startAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", hour12: true });

                return `
                  <tr data-queue-row="${appt._id}">
                    <td><span class="queue-number">${idx + 1}</span></td>
                    <td><strong>${esc(patientName)}</strong></td>
                    <td><code>${esc(appt.patientId?.mrn || "—")}</code></td>
                    <td>${esc(doctorName)} <small style="display:block;color:var(--muted);">${esc(spec)}</small></td>
                    <td>${timeStr}</td>
                    <td>${statusBadge(appt.status)}</td>
                    <td style="text-align:right">
                      <div class="table-actions" style="justify-content:flex-end;">
                        ${["HOSPITAL_ADMIN", "DOCTOR"].includes(role) ? `
                          <button class="admin-action-btn primary" data-action="start-visit" data-id="${appt._id}">Call Patient</button>
                        ` : ""}
                        <button class="admin-action-btn danger" data-action="cancel" data-id="${appt._id}">Cancel</button>
                      </div>
                    </td>
                  </tr>
                `;
              }).join("")}
            </tbody>
          </table>
        </div>
      ` : `
        <div style="padding:28px;text-align:center;background:var(--surface-2);border-radius:6px;">
          <p style="margin:0;color:var(--muted);font-size:13px;">No patients are currently in the waiting lobby. Check in arriving patients from the upcoming list below.</p>
        </div>
      `}
    </section>

    <!-- Upcoming Arrivals & Quick Check-in -->
    <section class="data-panel">
      <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:14px;">
        <h3 style="margin:0;font-size:16px;">
          Today's Scheduled Arrivals <span class="admin-badge-count">${upcoming.length}</span>
        </h3>
        <small style="color:var(--muted);">Check in patients as they report to the reception desk</small>
      </div>

      ${upcoming.length ? `
        <div class="table-scroll">
          <table class="data-table">
            <thead>
              <tr>
                <th>Time</th>
                <th>Patient</th>
                <th>MRN</th>
                <th>Phone</th>
                <th>Doctor</th>
                <th>Status</th>
                <th style="text-align:right">Reception Check-in</th>
              </tr>
            </thead>
            <tbody>
              ${upcoming.map((appt) => {
                const patientName = appt.patientId ? `${appt.patientId.firstName} ${appt.patientId.lastName || ""}`.trim() : "Patient";
                const doctorName = appt.doctorId?.userId?.name ? `Dr. ${appt.doctorId.userId.name}` : "Doctor";
                const timeStr = new Date(appt.startAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", hour12: true });

                return `
                  <tr data-upcoming-row="${appt._id}">
                    <td><strong>${timeStr}</strong></td>
                    <td>${esc(patientName)}</td>
                    <td><code>${esc(appt.patientId?.mrn || "—")}</code></td>
                    <td>${esc(appt.patientId?.phone || "—")}</td>
                    <td>${esc(doctorName)}</td>
                    <td>${statusBadge(appt.status)}</td>
                    <td style="text-align:right">
                      <div class="table-actions" style="justify-content:flex-end;">
                        ${appt.status === "PENDING" ? `
                          <button class="admin-action-btn primary" data-action="confirm-appt" data-id="${appt._id}">Confirm</button>
                        ` : `
                          <button class="admin-action-btn success" data-action="checkin-appt" data-id="${appt._id}">Check-in Patient</button>
                        `}
                      </div>
                    </td>
                  </tr>
                `;
              }).join("")}
            </tbody>
          </table>
        </div>
      ` : `
        <div style="padding:24px;text-align:center;background:var(--surface-2);border-radius:6px;">
          <p style="margin:0;color:var(--muted);font-size:13px;">No further unconfirmed or awaiting appointments scheduled for today.</p>
        </div>
      `}
    </section>
  `;
};

export const bindWaitingQueueView = (reload) => {
  document.querySelector("[data-refresh-queue-btn]")?.addEventListener("click", reload);

  document.querySelectorAll("[data-action='checkin-appt']").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const id = btn.dataset.id;
      try {
        await api.patch(`/appointments/${id}/status`, { status: "CHECKED_IN" });
        showToast("Patient checked in and placed into waiting queue.");
        reload();
      } catch (err) {
        showToast(err.message || "Failed to check in patient", "error");
      }
    });
  });

  document.querySelectorAll("[data-action='confirm-appt']").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const id = btn.dataset.id;
      try {
        await api.patch(`/appointments/${id}/status`, { status: "CONFIRMED" });
        showToast("Appointment confirmed.");
        reload();
      } catch (err) {
        showToast(err.message || "Failed to confirm appointment", "error");
      }
    });
  });

  document.querySelectorAll("[data-action='start-visit']").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const id = btn.dataset.id;
      try {
        await api.patch(`/appointments/${id}/status`, { status: "IN_PROGRESS" });
        showToast("Consultation marked as in-progress.");
        reload();
      } catch (err) {
        showToast(err.message || "Failed to start consultation", "error");
      }
    });
  });

  document.querySelectorAll("[data-action='cancel']").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const id = btn.dataset.id;
      const reason = prompt("Enter cancellation reason:");
      if (reason !== null) {
        try {
          await api.patch(`/appointments/${id}/status`, { status: "CANCELLED", reason });
          showToast("Appointment cancelled.");
          reload();
        } catch (err) {
          showToast(err.message || "Failed to cancel appointment", "error");
        }
      }
    });
  });
};
