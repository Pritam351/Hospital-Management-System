/**
 * Patient Portal — My Appointments
 *
 * Lists all appointments belonging to the authenticated patient.
 * Patient can cancel PENDING or CONFIRMED appointments.
 */
import { api } from "../../core/api/apiClient.js";
import { showToast } from "../../components/common/Toast.js";

const esc = (value = "") =>
  String(value ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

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

const cancellable = (status) => ["PENDING", "CONFIRMED"].includes(status);

export const renderPatientAppointments = (appointments) => {
  if (!appointments.length) {
    return `
      <section class="page-heading"><div><h2>My Appointments</h2><p>Your scheduled appointments.</p></div></section>
      <section class="admin-state state-empty">
        <h2>No appointments</h2>
        <p>You have no appointments on record.</p>
      </section>`;
  }

  const rows = appointments
    .map((a) => {
      const doctorName = a.doctorId?.userId?.name || "—";
      const specialty = a.doctorId?.specialisation || "—";
      const canCancel = cancellable(a.status);
      return `
        <tr>
          <td>${fmtDateTime(a.startAt)}</td>
          <td>${esc(doctorName)}</td>
          <td>${esc(specialty)}</td>
          <td>${esc(a.reason || "—")}</td>
          <td>${statusBadge(a.status)}</td>
          <td>
            ${canCancel
              ? `<button class="admin-button danger" data-cancel-appt="${esc(a._id)}" data-appt-status="${esc(a.status)}">Cancel</button>`
              : ""}
          </td>
        </tr>`;
    })
    .join("");

  return `
    <section class="page-heading">
      <div>
        <h2>My Appointments</h2>
        <p>Your scheduled appointments — most recent first.</p>
      </div>
    </section>
    <section class="data-panel">
      <div style="overflow-x:auto">
        <table class="data-table">
          <thead>
            <tr>
              <th>Date &amp; Time</th>
              <th>Doctor</th>
              <th>Specialisation</th>
              <th>Reason</th>
              <th>Status</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>${rows}</tbody>
        </table>
      </div>
    </section>`;
};

export const bindPatientAppointments = (onRefresh) => {
  document.querySelectorAll("[data-cancel-appt]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const id = btn.getAttribute("data-cancel-appt");
      if (!id) return;
      btn.disabled = true;
      btn.textContent = "Cancelling…";
      try {
        await api.patch(`/appointments/${id}/status`, { status: "CANCELLED" });
        showToast("Appointment cancelled.", "success");
        if (onRefresh) onRefresh();
      } catch (err) {
        showToast(err.message, "error");
        btn.disabled = false;
        btn.textContent = "Cancel";
      }
    });
  });
};
