import { api } from "../../core/api/apiClient.js";
import { showToast } from "../../components/common/Toast.js";
import { statusBadge } from "../../components/common/Table.js";

const esc = (val = "") => String(val ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

export const renderAppointmentsView = (appointments = [], doctors = [], patients = [], role = "HOSPITAL_ADMIN") => {
  const isReceptionistOrAdmin = ["HOSPITAL_ADMIN", "RECEPTIONIST"].includes(role);
  const todayStr = new Date().toISOString().slice(0, 10);

  return `
    <section class="page-heading">
      <div>
        <h2>Appointment Management</h2>
        <p>Monitor patient appointments, handle check-in, schedule changes and status workflows.</p>
      </div>
      ${isReceptionistOrAdmin ? `
        <button class="admin-button primary" data-open-booking-modal>+ Book Appointment</button>
      ` : ""}
    </section>

    <section class="data-panel">
      <div class="admin-toolbar">
        <div class="table-search" style="margin-bottom:0;">
          <input type="search" placeholder="Search by patient MRN or name..." data-appt-search />
        </div>
        <div class="admin-filters">
          <select data-appt-doc-filter>
            <option value="ALL">All Doctors</option>
            ${doctors.map((d) => `<option value="${d._id}">Dr. ${esc(d.userId?.name || "Doctor")} (${esc(d.specialisation)})</option>`).join("")}
          </select>
          <select data-appt-status-filter>
            <option value="ALL">All Statuses</option>
            <option value="PENDING">Pending</option>
            <option value="CONFIRMED">Confirmed</option>
            <option value="CHECKED_IN">Checked In</option>
            <option value="IN_PROGRESS">In Progress</option>
            <option value="COMPLETED">Completed</option>
            <option value="CANCELLED">Cancelled</option>
            <option value="NO_SHOW">No Show</option>
          </select>
          <input type="date" data-appt-date-filter title="Filter by appointment date" />
          <button type="button" class="admin-action-btn" data-appt-today-btn>Today</button>
          <button type="button" class="admin-action-btn" data-appt-reset-btn title="Clear date filter">Clear Date</button>
        </div>
      </div>

      <div data-appt-table-wrapper>
        ${renderAppointmentsTable(appointments, role)}
      </div>
    </section>

    <div data-appt-modal-container></div>
  `;
};

export const renderAppointmentsTable = (appointments = [], role = "HOSPITAL_ADMIN") => {
  if (!appointments.length) {
    return `<section class="admin-state"><h2>No appointments found</h2><p>No appointment records match the selected search and filter criteria.</p></section>`;
  }

  const isReceptionist = role === "RECEPTIONIST";
  const isAdmin = role === "HOSPITAL_ADMIN";
  const isDoctor = role === "DOCTOR";

  return `
    <div class="table-scroll">
      <table class="data-table">
        <thead>
          <tr>
            <th>Patient</th>
            <th>MRN</th>
            <th>Doctor</th>
            <th>Specialisation</th>
            <th>Scheduled Time</th>
            <th>Status</th>
            <th>Reason</th>
            <th style="text-align:right">Actions</th>
          </tr>
        </thead>
        <tbody>
          ${appointments.map((appt) => {
            const patientName = appt.patientId ? `${appt.patientId.firstName} ${appt.patientId.lastName || ""}`.trim() : "Patient";
            const patientMrn = appt.patientId?.mrn || "—";
            const doctorName = appt.doctorId?.userId?.name ? `Dr. ${appt.doctorId.userId.name}` : "Doctor";
            const spec = appt.doctorId?.specialisation || "—";
            const start = new Date(appt.startAt);
            const dateFormatted = start.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
            const timeFormatted = start.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", hour12: true });

            return `
              <tr data-appt-row="${appt._id}">
                <td><strong>${esc(patientName)}</strong></td>
                <td><code>${esc(patientMrn)}</code></td>
                <td>${esc(doctorName)}</td>
                <td><small>${esc(spec)}</small></td>
                <td>
                  <div>${dateFormatted}</div>
                  <small style="color:var(--muted);">${timeFormatted}</small>
                </td>
                <td>${statusBadge(appt.status)}</td>
                <td><small title="${esc(appt.reason || "")}">${esc((appt.reason || "—").length > 30 ? appt.reason.slice(0, 30) + "…" : appt.reason || "—")}</small></td>
                <td style="text-align:right">
                  <div class="table-actions" style="justify-content:flex-end;">
                    <button type="button" class="admin-action-btn" data-action="view" data-id="${appt._id}">Details</button>

                    ${appt.status === "PENDING" && (isAdmin || isReceptionist) ? `
                      <button type="button" class="admin-action-btn primary" data-action="status" data-status="CONFIRMED" data-id="${appt._id}">Confirm</button>
                      <button type="button" class="admin-action-btn danger" data-action="cancel" data-id="${appt._id}">Cancel</button>
                    ` : ""}

                    ${appt.status === "CONFIRMED" ? `
                      ${(isAdmin || isReceptionist) ? `
                        <button type="button" class="admin-action-btn success" data-action="status" data-status="CHECKED_IN" data-id="${appt._id}">Check-in</button>
                        <button type="button" class="admin-action-btn" data-action="reschedule" data-id="${appt._id}">Reschedule</button>
                        <button type="button" class="admin-action-btn warning" data-action="status" data-status="NO_SHOW" data-id="${appt._id}">No-show</button>
                        <button type="button" class="admin-action-btn danger" data-action="cancel" data-id="${appt._id}">Cancel</button>
                      ` : ""}
                    ` : ""}

                    ${appt.status === "CHECKED_IN" ? `
                      ${(isAdmin || isDoctor) ? `
                        <button type="button" class="admin-action-btn primary" data-action="status" data-status="IN_PROGRESS" data-id="${appt._id}">Start Visit</button>
                      ` : ""}
                      ${(isAdmin || isReceptionist) ? `
                        <button type="button" class="admin-action-btn danger" data-action="cancel" data-id="${appt._id}">Cancel</button>
                      ` : ""}
                    ` : ""}

                    ${appt.status === "IN_PROGRESS" && (isAdmin || isDoctor) ? `
                      <button type="button" class="admin-action-btn success" data-action="status" data-status="COMPLETED" data-id="${appt._id}">Complete</button>
                    ` : ""}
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

export const bindAppointmentsView = (initialAppointments = [], doctors = [], patients = [], role = "HOSPITAL_ADMIN", reload) => {
  let currentList = [...initialAppointments];
  const tableWrapper = document.querySelector("[data-appt-table-wrapper]");
  const searchInput = document.querySelector("[data-appt-search]");
  const docFilter = document.querySelector("[data-appt-doc-filter]");
  const statusFilter = document.querySelector("[data-appt-status-filter]");
  const dateFilter = document.querySelector("[data-appt-date-filter]");
  const todayBtn = document.querySelector("[data-appt-today-btn]");
  const resetBtn = document.querySelector("[data-appt-reset-btn]");
  const modalContainer = document.querySelector("[data-appt-modal-container]");

  const applyFilters = () => {
    const term = (searchInput?.value || "").trim().toLowerCase();
    const docId = docFilter?.value || "ALL";
    const status = statusFilter?.value || "ALL";
    const selectedDate = dateFilter?.value || "";

    const filtered = currentList.filter((appt) => {
      const patientName = appt.patientId ? `${appt.patientId.firstName} ${appt.patientId.lastName || ""}`.toLowerCase() : "";
      const mrn = (appt.patientId?.mrn || "").toLowerCase();
      const matchQuery = !term || patientName.includes(term) || mrn.includes(term);
      const matchDoc = docId === "ALL" || String(appt.doctorId?._id || appt.doctorId) === docId;
      const matchStatus = status === "ALL" || appt.status === status;
      const matchDate = !selectedDate || (appt.startAt && appt.startAt.slice(0, 10) === selectedDate);
      return matchQuery && matchDoc && matchStatus && matchDate;
    });

    if (tableWrapper) tableWrapper.innerHTML = renderAppointmentsTable(filtered, role);
    bindTableActions();
  };

  const bindTableActions = () => {
    document.querySelectorAll("[data-appt-row] button[data-action]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const action = btn.dataset.action;
        const id = btn.dataset.id;
        const appt = currentList.find((a) => a._id === id);
        if (!appt) return;

        if (action === "view") {
          const patientName = appt.patientId ? `${appt.patientId.firstName} ${appt.patientId.lastName || ""}`.trim() : "—";
          const doctorName = appt.doctorId?.userId?.name ? `Dr. ${appt.doctorId.userId.name}` : "Doctor";
          const start = new Date(appt.startAt);
          const end = new Date(appt.endAt);

          modalContainer.innerHTML = `
            <div class="admin-modal-backdrop" data-modal-close>
              <div class="admin-modal-content" onclick="event.stopPropagation()">
                <div class="admin-modal-header">
                  <h3>Appointment Details</h3>
                  <button class="admin-modal-close" data-modal-close>&times;</button>
                </div>
                <div class="admin-details-grid">
                  <div class="admin-detail-item"><label>Status</label><div>${statusBadge(appt.status)}</div></div>
                  <div class="admin-detail-item"><label>Appointment ID</label><span><code>${appt._id}</code></span></div>
                  <div class="admin-detail-item"><label>Patient Name</label><span>${esc(patientName)}</span></div>
                  <div class="admin-detail-item"><label>Patient MRN</label><span><code>${esc(appt.patientId?.mrn || "—")}</code></span></div>
                  <div class="admin-detail-item"><label>Patient Phone</label><span>${esc(appt.patientId?.phone || "—")}</span></div>
                  <div class="admin-detail-item"><label>Doctor</label><span>${esc(doctorName)} (${esc(appt.doctorId?.specialisation || "—")})</span></div>
                  <div class="admin-detail-item"><label>Scheduled Start</label><span>${start.toLocaleString()}</span></div>
                  <div class="admin-detail-item"><label>Scheduled End</label><span>${end.toLocaleString()}</span></div>
                  <div class="admin-detail-item" style="grid-column:1/-1;"><label>Reason for Visit</label><div>${esc(appt.reason || "None recorded.")}</div></div>
                  ${appt.cancellationReason ? `
                    <div class="admin-detail-item" style="grid-column:1/-1;"><label>Cancellation Reason</label><div style="color:var(--error);">${esc(appt.cancellationReason)}</div></div>
                  ` : ""}
                </div>
                <div class="form-actions" style="margin-top:20px;">
                  <button class="admin-button secondary" data-modal-close>Close</button>
                </div>
              </div>
            </div>
          `;
          modalContainer.querySelectorAll("[data-modal-close]").forEach((c) => c.addEventListener("click", () => { modalContainer.innerHTML = ""; }));
        } else if (action === "status") {
          const nextStatus = btn.dataset.status;
          try {
            await api.patch(`/appointments/${appt._id}/status`, { status: nextStatus });
            showToast(`Appointment status changed to ${nextStatus}.`);
            reload();
          } catch (err) {
            showToast(err.message || "Failed to update appointment status", "error");
          }
        } else if (action === "cancel") {
          modalContainer.innerHTML = `
            <div class="admin-modal-backdrop" data-modal-close>
              <div class="admin-modal-content" onclick="event.stopPropagation()" style="max-width:440px;">
                <div class="admin-modal-header">
                  <h3>Cancel Appointment</h3>
                  <button class="admin-modal-close" data-modal-close>&times;</button>
                </div>
                <form data-cancel-form class="admin-form" style="grid-template-columns:1fr;">
                  <p style="margin:0 0 12px;color:var(--muted);font-size:13px;">
                    Are you sure you want to cancel this appointment for <strong>${esc(appt.patientId?.firstName || "Patient")}</strong>?
                  </p>
                  <label class="admin-field">
                    <span>Cancellation Reason</span>
                    <textarea name="reason" placeholder="Reason for cancellation (patient request, physician unavailable, etc.)"></textarea>
                  </label>
                  <div class="form-actions">
                    <button type="button" class="admin-button secondary" data-modal-close>Keep appointment</button>
                    <button type="submit" class="admin-button danger">Confirm cancellation</button>
                  </div>
                </form>
              </div>
            </div>
          `;
          modalContainer.querySelectorAll("[data-modal-close]").forEach((c) => c.addEventListener("click", () => { modalContainer.innerHTML = ""; }));
          modalContainer.querySelector("[data-cancel-form]").addEventListener("submit", async (e) => {
            e.preventDefault();
            const fd = new FormData(e.target);
            try {
              await api.patch(`/appointments/${appt._id}/status`, {
                status: "CANCELLED",
                reason: fd.get("reason").trim(),
              });
              showToast("Appointment cancelled.");
              modalContainer.innerHTML = "";
              reload();
            } catch (err) {
              showToast(err.message || "Failed to cancel appointment", "error");
            }
          });
        } else if (action === "reschedule") {
          const doctorId = appt.doctorId?._id || appt.doctorId;
          const defaultDate = new Date(Date.now() + 86400000).toISOString().slice(0, 10);

          modalContainer.innerHTML = `
            <div class="admin-modal-backdrop" data-modal-close>
              <div class="admin-modal-content" onclick="event.stopPropagation()">
                <div class="admin-modal-header">
                  <h3>Reschedule Appointment</h3>
                  <button class="admin-modal-close" data-modal-close>&times;</button>
                </div>
                <form data-reschedule-form class="admin-form" style="grid-template-columns:1fr;">
                  <p style="margin:0;font-size:13px;color:var(--muted);">
                    Select a new available date and slot for <strong>${esc(appt.patientId?.firstName || "Patient")}</strong> with <strong>Dr. ${esc(appt.doctorId?.userId?.name || "Doctor")}</strong>.
                  </p>
                  <label class="admin-field">
                    <span>Select New Date <b aria-hidden="true">*</b></span>
                    <input type="date" name="rescheduleDate" value="${defaultDate}" min="${new Date().toISOString().slice(0, 10)}" data-reschedule-date />
                  </label>
                  <div>
                    <label class="admin-field"><span>Available Slots <b aria-hidden="true">*</b></span></label>
                    <div data-reschedule-slots style="margin-top:6px;">
                      <div class="admin-spinner"></div> Loading available slots...
                    </div>
                  </div>
                  <input type="hidden" name="selectedSlot" data-selected-slot />
                  <div class="form-actions">
                    <button type="button" class="admin-button secondary" data-modal-close>Cancel</button>
                    <button type="submit" class="admin-button primary" data-reschedule-submit disabled>Confirm Reschedule</button>
                  </div>
                </form>
              </div>
            </div>
          `;
          modalContainer.querySelectorAll("[data-modal-close]").forEach((c) => c.addEventListener("click", () => { modalContainer.innerHTML = ""; }));

          const slotsArea = modalContainer.querySelector("[data-reschedule-slots]");
          const dateInput = modalContainer.querySelector("[data-reschedule-date]");
          const slotInput = modalContainer.querySelector("[data-selected-slot]");
          const submitBtn = modalContainer.querySelector("[data-reschedule-submit]");

          const fetchSlots = async (targetDate) => {
            slotsArea.innerHTML = '<div class="admin-spinner"></div> Loading slots...';
            try {
              const res = await api.get(`/doctors/${doctorId}/availability?date=${targetDate}`);
              const slots = res.slots || [];
              if (!slots.length) {
                slotsArea.innerHTML = '<p style="color:var(--muted);font-size:13px;">No available slots on this date.</p>';
                submitBtn.disabled = true;
                return;
              }
              slotsArea.innerHTML = `
                <div class="slot-grid">
                  ${slots.map((s) => {
                    const timeStr = new Date(s.startAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", hour12: true });
                    return `<button type="button" class="slot-btn" data-slot="${s.startAt}"><strong>${timeStr}</strong></button>`;
                  }).join("")}
                </div>
              `;
              slotsArea.querySelectorAll(".slot-btn").forEach((sBtn) => {
                sBtn.addEventListener("click", () => {
                  slotsArea.querySelectorAll(".slot-btn").forEach((b) => b.classList.remove("selected"));
                  sBtn.classList.add("selected");
                  slotInput.value = sBtn.dataset.slot;
                  submitBtn.disabled = false;
                });
              });
            } catch (err) {
              slotsArea.innerHTML = `<p style="color:var(--error);font-size:13px;">${esc(err.message)}</p>`;
            }
          };

          dateInput.addEventListener("change", () => fetchSlots(dateInput.value));
          fetchSlots(defaultDate);

          modalContainer.querySelector("[data-reschedule-form]").addEventListener("submit", async (e) => {
            e.preventDefault();
            const startAt = slotInput.value;
            if (!startAt) {
              showToast("Please choose an available slot.", "error");
              return;
            }
            try {
              await api.patch(`/appointments/${appt._id}`, { startAt });
              showToast("Appointment rescheduled successfully.");
              modalContainer.innerHTML = "";
              reload();
            } catch (err) {
              showToast(err.message || "Failed to reschedule appointment", "error");
            }
          });
        }
      });
    });
  };

  searchInput?.addEventListener("input", applyFilters);
  docFilter?.addEventListener("change", applyFilters);
  statusFilter?.addEventListener("change", applyFilters);
  dateFilter?.addEventListener("change", applyFilters);

  todayBtn?.addEventListener("click", () => {
    const today = new Date().toISOString().slice(0, 10);
    if (dateFilter) dateFilter.value = today;
    applyFilters();
  });

  resetBtn?.addEventListener("click", () => {
    if (dateFilter) dateFilter.value = "";
    applyFilters();
  });

  bindTableActions();

  // Booking Modal
  document.querySelector("[data-open-booking-modal]")?.addEventListener("click", () => {
    const activeDoctors = doctors.filter((d) => d.isActive && d.approvalStatus === "APPROVED");
    const defaultDate = new Date().toISOString().slice(0, 10);

    modalContainer.innerHTML = `
      <div class="admin-modal-backdrop" data-modal-close>
        <div class="admin-modal-content" onclick="event.stopPropagation()">
          <div class="admin-modal-header">
            <h3>Book New Appointment</h3>
            <button class="admin-modal-close" data-modal-close>&times;</button>
          </div>
          <form data-book-appt-form class="admin-form">
            <label class="admin-field" style="grid-column:1/-1;">
              <span>Select Patient <b aria-hidden="true">*</b></span>
              <select name="patientId" required>
                <option value="">Choose registered patient</option>
                ${patients.map((p) => `<option value="${p._id}">${esc(p.mrn)} — ${esc(p.firstName)} ${esc(p.lastName || "")} (${esc(p.phone)})</option>`).join("")}
              </select>
            </label>
            <label class="admin-field">
              <span>Select Doctor <b aria-hidden="true">*</b></span>
              <select name="doctorId" required data-book-doc-select>
                <option value="">Choose approved doctor</option>
                ${activeDoctors.map((d) => `<option value="${d._id}">Dr. ${esc(d.userId?.name || "Doctor")} — ${esc(d.specialisation)}</option>`).join("")}
              </select>
            </label>
            <label class="admin-field">
              <span>Appointment Date <b aria-hidden="true">*</b></span>
              <input type="date" name="date" required value="${defaultDate}" min="${defaultDate}" data-book-date-input />
            </label>
            <div style="grid-column:1/-1;">
              <label class="admin-field"><span>Available Slots <b aria-hidden="true">*</b></span></label>
              <div data-booking-slots-container style="margin-top:6px;">
                <p style="color:var(--muted);font-size:13px;">Select a doctor and date to load available appointment slots.</p>
              </div>
            </div>
            <input type="hidden" name="startAt" data-booking-selected-slot />
            <label class="admin-field" style="grid-column:1/-1;">
              <span>Reason for Visit</span>
              <textarea name="reason" placeholder="Symptoms, routine consultation, follow-up..."></textarea>
            </label>
            <div class="form-actions">
              <button type="button" class="admin-button secondary" data-modal-close>Cancel</button>
              <button type="submit" class="admin-button primary" data-book-submit-btn disabled>Book Appointment</button>
            </div>
          </form>
        </div>
      </div>
    `;

    modalContainer.querySelectorAll("[data-modal-close]").forEach((c) => c.addEventListener("click", () => { modalContainer.innerHTML = ""; }));

    const docSelect = modalContainer.querySelector("[data-book-doc-select]");
    const dateInput = modalContainer.querySelector("[data-book-date-input]");
    const slotsContainer = modalContainer.querySelector("[data-booking-slots-container]");
    const startAtInput = modalContainer.querySelector("[data-booking-selected-slot]");
    const submitBtn = modalContainer.querySelector("[data-book-submit-btn]");

    const loadBookingSlots = async () => {
      const docId = docSelect.value;
      const dateVal = dateInput.value;
      startAtInput.value = "";
      submitBtn.disabled = true;
      if (!docId || !dateVal) {
        slotsContainer.innerHTML = '<p style="color:var(--muted);font-size:13px;">Select a doctor and date to load available appointment slots.</p>';
        return;
      }

      slotsContainer.innerHTML = '<div class="admin-spinner"></div> Checking doctor availability...';
      try {
        const res = await api.get(`/doctors/${docId}/availability?date=${dateVal}`);
        const slots = res.slots || [];
        if (!slots.length) {
          slotsContainer.innerHTML = '<p style="color:var(--muted);font-size:13px;">No available appointment slots found on this date.</p>';
          submitBtn.disabled = true;
          return;
        }

        slotsContainer.innerHTML = `
          <div class="slot-grid">
            ${slots.map((s) => {
              const timeStr = new Date(s.startAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", hour12: true });
              return `<button type="button" class="slot-btn" data-slot="${s.startAt}"><strong>${timeStr}</strong></button>`;
            }).join("")}
          </div>
        `;

        slotsContainer.querySelectorAll(".slot-btn").forEach((sBtn) => {
          sBtn.addEventListener("click", () => {
            slotsContainer.querySelectorAll(".slot-btn").forEach((b) => b.classList.remove("selected"));
            sBtn.classList.add("selected");
            startAtInput.value = sBtn.dataset.slot;
            submitBtn.disabled = false;
          });
        });
      } catch (err) {
        slotsContainer.innerHTML = `<p style="color:var(--error);font-size:13px;">${esc(err.message || "Failed to load doctor availability.")}</p>`;
        startAtInput.value = "";
        submitBtn.disabled = true;
      }
    };

    docSelect.addEventListener("change", loadBookingSlots);
    dateInput.addEventListener("change", loadBookingSlots);

    modalContainer.querySelector("[data-book-appt-form]").addEventListener("submit", async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const startAt = startAtInput.value;
      if (!startAt) {
        showToast("Please choose an available appointment slot.", "error");
        return;
      }

      try {
        await api.post("/appointments", {
          patientId: fd.get("patientId"),
          doctorId: fd.get("doctorId"),
          startAt,
          reason: fd.get("reason").trim(),
        });
        showToast("Appointment booked successfully.");
        modalContainer.innerHTML = "";
        reload();
      } catch (err) {
        showToast(err.message || "Failed to book appointment", "error");
      }
    });
  });
};
