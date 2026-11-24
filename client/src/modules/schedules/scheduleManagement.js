import { api } from "../../core/api/apiClient.js";
import { showToast } from "../../components/common/Toast.js";
import { statusBadge } from "../../components/common/Table.js";

const esc = (val = "") => String(val ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

export const renderScheduleView = (doctors = [], selectedDoctorId = null) => {
  const activeDoctors = doctors.filter((d) => d.isActive && d.approvalStatus === "APPROVED");
  const currentDoctorId = selectedDoctorId || (activeDoctors[0]?._id) || "";

  return `
    <section class="page-heading">
      <div>
        <h2>Doctor Schedule Management</h2>
        <p>Configure weekly consultation hours, manage leaves/exceptions and preview slot availability.</p>
      </div>
    </section>

    <div class="data-panel" style="margin-bottom:20px;">
      <div class="admin-toolbar" style="margin-bottom:0;">
        <label class="admin-field" style="flex:1;max-width:440px;">
          <span>Select Doctor <b aria-hidden="true">*</b></span>
          <select data-schedule-doc-select>
            ${activeDoctors.length === 0 ? '<option value="">No approved active doctors available</option>' : ""}
            ${activeDoctors.map((doc) => `
              <option value="${doc._id}" ${doc._id === currentDoctorId ? "selected" : ""}>
                ${esc(doc.userId?.name || "Doctor")} — ${esc(doc.specialisation)} (${esc(doc.registrationNumber)})
              </option>
            `).join("")}
          </select>
        </label>
      </div>
    </div>

    <div data-schedule-content>
      <!-- Loaded dynamically based on selected doctor -->
    </div>

    <div data-schedule-modal-container></div>
  `;
};

export const renderDoctorScheduleDetails = (doctor, schedules = [], availabilityDate = null, availableSlots = []) => {
  const activeSchedule = schedules.find((s) => s.isActive) || schedules[0] || null;
  const today = availabilityDate || new Date().toISOString().slice(0, 10);

  return `
    <div class="card-grid">
      <article class="profile-card" style="grid-column: 1 / -1;">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;flex-wrap:wrap;gap:12px;">
          <div>
            <h3>Schedule Overview — ${esc(doctor.userId?.name || "Doctor")}</h3>
            <p style="margin:0;color:var(--muted);font-size:13px;">
              Specialisation: <strong>${esc(doctor.specialisation)}</strong> &bull; Registration: <code>${esc(doctor.registrationNumber)}</code>
            </p>
          </div>
          <div>
            ${activeSchedule ? statusBadge(activeSchedule.isActive ? "ACTIVE" : "INACTIVE") : '<span class="status-badge warning">NO SCHEDULE CONFIGURED</span>'}
          </div>
        </div>

        ${activeSchedule ? `
          <div style="margin-top:16px;">
            <h4 style="font-size:14px;margin:0 0 10px;color:var(--text);">Weekly Working Periods</h4>
            <div class="table-scroll">
              <table class="data-table">
                <thead>
                  <tr>
                    <th>Day</th>
                    <th>Hours</th>
                    <th>Slot Duration</th>
                    <th>Breaks / Recess</th>
                  </tr>
                </thead>
                <tbody>
                  ${(activeSchedule.weekly || []).sort((a,b) => a.day - b.day).map((rule) => {
                    const breakText = (rule.breaks || []).map((b) => `${b.start} – ${b.end}`).join(", ") || "None";
                    return `
                      <tr>
                        <td><strong>${DAYS[rule.day]}</strong></td>
                        <td><code>${rule.start} – ${rule.end}</code></td>
                        <td>${rule.slotDuration} minutes</td>
                        <td><small>${esc(breakText)}</small></td>
                      </tr>
                    `;
                  }).join("")}
                </tbody>
              </table>
            </div>

            <div style="display:flex;justify-content:space-between;align-items:center;margin:24px 0 10px;">
              <h4 style="font-size:14px;margin:0;color:var(--text);">Exceptions & Blocked Availability (Leaves / Holidays)</h4>
              <button class="admin-action-btn primary" data-action="add-exception" data-schedule-id="${activeSchedule._id}">+ Add Exception</button>
            </div>
            ${(activeSchedule.exceptions || []).length ? `
              <div class="table-scroll">
                <table class="data-table">
                  <thead>
                    <tr>
                      <th>Date</th>
                      <th>Type</th>
                      <th>Hours</th>
                      <th style="text-align:right">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${activeSchedule.exceptions.map((ex, idx) => `
                      <tr>
                        <td><strong>${new Date(ex.date).toLocaleDateString()}</strong></td>
                        <td><span class="status-badge ${ex.type === "LEAVE" ? "danger" : ex.type === "HOLIDAY" ? "warning" : "neutral"}">${esc(ex.type)}</span></td>
                        <td>${ex.type === "CUSTOM_HOURS" ? `<code>${ex.start || "—"} – ${ex.end || "—"}</code>` : "Full Day Blocked"}</td>
                        <td style="text-align:right">
                          <button class="admin-action-btn danger" data-action="delete-exception" data-schedule-id="${activeSchedule._id}" data-index="${idx}">Remove</button>
                        </td>
                      </tr>
                    `).join("")}
                  </tbody>
                </table>
              </div>
            ` : '<p style="color:var(--muted);font-size:13px;margin:4px 0 16px;">No exceptions, leaves or holidays recorded for this schedule.</p>'}

            <div style="display:flex;gap:10px;margin-top:20px;border-top:1px solid var(--border);padding-top:16px;">
              <button class="admin-button secondary" data-action="edit-schedule" data-schedule-id="${activeSchedule._id}">Edit schedule</button>
              <button class="admin-button ${activeSchedule.isActive ? "danger" : "secondary"}" data-action="toggle-schedule-active" data-schedule-id="${activeSchedule._id}" data-active="${activeSchedule.isActive}">
                ${activeSchedule.isActive ? "Deactivate schedule" : "Activate schedule"}
              </button>
            </div>
          </div>
        ` : `
          <div style="padding:24px;text-align:center;background:var(--surface-2);border-radius:6px;margin-top:16px;">
            <p style="margin:0 0 12px;color:var(--muted);">This doctor has no active schedule. Set weekly hours below to enable appointment booking.</p>
          </div>
        `}
      </article>
    </div>

    <!-- Configure / Replace Schedule -->
    <details class="create-panel" data-configure-schedule-panel ${activeSchedule ? "" : "open"}>
      <summary>${activeSchedule ? "Replace or configure new schedule" : "Set doctor weekly schedule"}</summary>
      <form data-create-schedule-form class="admin-form">
        <p style="grid-column:1/-1;margin:0 0 8px;color:var(--muted);font-size:13px;">
          Define standard recurring consultation hours across days of the week.
        </p>

        <div style="grid-column:1/-1;" data-rules-container>
          <div class="schedule-rule-row" data-rule-row>
            <label class="admin-field">
              <span>Day of Week</span>
              <select name="rule_day" required>
                <option value="1">Monday</option>
                <option value="2">Tuesday</option>
                <option value="3">Wednesday</option>
                <option value="4">Thursday</option>
                <option value="5">Friday</option>
                <option value="6">Saturday</option>
                <option value="0">Sunday</option>
              </select>
            </label>
            <label class="admin-field">
              <span>Start Time</span>
              <input type="time" name="rule_start" value="09:00" required />
            </label>
            <label class="admin-field">
              <span>End Time</span>
              <input type="time" name="rule_end" value="17:00" required />
            </label>
            <label class="admin-field">
              <span>Slot Duration (min)</span>
              <select name="rule_duration" required>
                <option value="15">15 mins</option>
                <option value="20">20 mins</option>
                <option value="30" selected>30 mins</option>
                <option value="45">45 mins</option>
                <option value="60">60 mins</option>
              </select>
            </label>
            <label class="admin-field">
              <span>Break (optional)</span>
              <div style="display:flex;gap:4px;align-items:center;">
                <input type="time" name="rule_break_start" placeholder="Start" style="width:105px;" />
                <span>–</span>
                <input type="time" name="rule_break_end" placeholder="End" style="width:105px;" />
              </div>
            </label>
            <button type="button" class="admin-action-btn danger" data-remove-rule style="margin-bottom:6px;">&times;</button>
          </div>
        </div>

        <div style="grid-column:1/-1;display:flex;gap:10px;">
          <button type="button" class="admin-action-btn" data-add-rule>+ Add another day</button>
        </div>

        <div class="form-actions">
          <button type="submit" class="admin-button primary">${activeSchedule ? "Replace active schedule" : "Save doctor schedule"}</button>
        </div>
      </form>
    </details>

    <!-- Slot Availability Checker -->
    <section class="data-panel" style="margin-top:20px;">
      <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:12px;margin-bottom:14px;">
        <div>
          <h3 style="margin:0;font-size:16px;">Available Appointment Slots Preview</h3>
          <p style="margin:0;color:var(--muted);font-size:13px;">Verify generated booking slots for any date based on schedules, leaves, and existing bookings.</p>
        </div>
        <div class="admin-filters">
          <label style="display:flex;align-items:center;gap:8px;font-size:13px;font-weight:500;">
            <span>Test Date:</span>
            <input type="date" value="${today}" data-availability-date style="width:160px;" />
          </label>
          <button type="button" class="admin-button secondary" data-check-slots-btn>Check slots</button>
        </div>
      </div>

      <div data-slots-preview>
        ${renderSlotsPreview(availableSlots, today)}
      </div>
    </section>
  `;
};

export const renderSlotsPreview = (slots = [], dateStr = "") => {
  if (!slots.length) {
    return `
      <div style="padding:24px;text-align:center;background:var(--surface-2);border-radius:6px;">
        <p style="margin:0;color:var(--muted);font-size:13px;">No available slots on <strong>${dateStr}</strong> (doctor is not scheduled, on leave, or all slots are booked).</p>
      </div>
    `;
  }

  return `
    <div>
      <p style="margin:0 0 10px;font-size:13px;color:var(--success);font-weight:600;">
        &bull; ${slots.length} available appointment slot${slots.length === 1 ? "" : "s"} found for ${new Date(dateStr).toLocaleDateString("en-US", { weekday: "long", year: "numeric", month: "short", day: "numeric" })}:
      </p>
      <div class="slot-grid">
        ${slots.map((slot) => {
          const start = new Date(slot.startAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", hour12: true });
          const end = new Date(slot.endAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", hour12: true });
          return `
            <div class="slot-btn" style="cursor:default;">
              <strong>${start}</strong>
              <small style="color:var(--muted);">${end}</small>
            </div>
          `;
        }).join("")}
      </div>
    </div>
  `;
};

const createRuleRowHtml = (rule = null) => {
  const day = rule ? rule.day : 1;
  const start = rule ? rule.start : "09:00";
  const end = rule ? rule.end : "17:00";
  const duration = rule ? rule.slotDuration : 30;
  const firstBreak = rule?.breaks?.[0] || null;
  const bStart = firstBreak ? firstBreak.start : "";
  const bEnd = firstBreak ? firstBreak.end : "";

  return `
    <div class="schedule-rule-row" data-rule-row>
      <label class="admin-field">
        <span>Day of Week</span>
        <select name="rule_day" required>
          <option value="1" ${day === 1 ? "selected" : ""}>Monday</option>
          <option value="2" ${day === 2 ? "selected" : ""}>Tuesday</option>
          <option value="3" ${day === 3 ? "selected" : ""}>Wednesday</option>
          <option value="4" ${day === 4 ? "selected" : ""}>Thursday</option>
          <option value="5" ${day === 5 ? "selected" : ""}>Friday</option>
          <option value="6" ${day === 6 ? "selected" : ""}>Saturday</option>
          <option value="0" ${day === 0 ? "selected" : ""}>Sunday</option>
        </select>
      </label>
      <label class="admin-field">
        <span>Start Time</span>
        <input type="time" name="rule_start" value="${start}" required />
      </label>
      <label class="admin-field">
        <span>End Time</span>
        <input type="time" name="rule_end" value="${end}" required />
      </label>
      <label class="admin-field">
        <span>Slot Duration (min)</span>
        <select name="rule_duration" required>
          <option value="15" ${duration === 15 ? "selected" : ""}>15 mins</option>
          <option value="20" ${duration === 20 ? "selected" : ""}>20 mins</option>
          <option value="30" ${duration === 30 ? "selected" : ""}>30 mins</option>
          <option value="45" ${duration === 45 ? "selected" : ""}>45 mins</option>
          <option value="60" ${duration === 60 ? "selected" : ""}>60 mins</option>
        </select>
      </label>
      <label class="admin-field">
        <span>Break (optional)</span>
        <div style="display:flex;gap:4px;align-items:center;">
          <input type="time" name="rule_break_start" value="${bStart}" placeholder="Start" style="width:105px;" />
          <span>–</span>
          <input type="time" name="rule_break_end" value="${bEnd}" placeholder="End" style="width:105px;" />
        </div>
      </label>
      <button type="button" class="admin-action-btn danger" data-remove-rule style="margin-bottom:6px;">&times;</button>
    </div>
  `;
};

export const bindScheduleView = (doctors = [], initialDoctorId = null) => {
  const docSelect = document.querySelector("[data-schedule-doc-select]");
  const contentArea = document.querySelector("[data-schedule-content]");
  const modalContainer = document.querySelector("[data-schedule-modal-container]");

  const loadDoctorSchedule = async (doctorId, testDate = null) => {
    if (!doctorId) {
      contentArea.innerHTML = `<section class="admin-state"><h2>No doctor selected</h2><p>Please select an approved doctor from the dropdown.</p></section>`;
      return;
    }

    const doctor = doctors.find((d) => d._id === doctorId);
    if (!doctor) return;

    contentArea.innerHTML = `<section class="admin-state"><div class="admin-spinner"></div><p>Loading doctor schedule...</p></section>`;

    try {
      const scheduleRes = await api.get(`/doctors/${doctorId}/schedules`);
      const schedules = scheduleRes.schedules || [];
      const queryDate = testDate || new Date().toISOString().slice(0, 10);

      let slots = [];
      try {
        const slotRes = await api.get(`/doctors/${doctorId}/availability?date=${queryDate}`);
        slots = slotRes.slots || [];
      } catch {
        slots = [];
      }

      contentArea.innerHTML = renderDoctorScheduleDetails(doctor, schedules, queryDate, slots);
      bindScheduleActions(doctor, schedules, queryDate);
    } catch (err) {
      contentArea.innerHTML = `
        <section class="admin-state state-error">
          <h2>Schedule unavailable</h2>
          <p>${esc(err.message || "Failed to load doctor schedule")}</p>
        </section>
      `;
    }
  };

  const bindScheduleActions = (doctor, schedules, currentDate) => {
    const activeSchedule = schedules.find((s) => s.isActive) || schedules[0] || null;

    // Check slots button
    document.querySelector("[data-check-slots-btn]")?.addEventListener("click", () => {
      const dateInput = document.querySelector("[data-availability-date]");
      if (dateInput?.value) {
        loadDoctorSchedule(doctor._id, dateInput.value);
      }
    });

    // Helper to extract and validate weekly periods from rows
    const extractWeeklyRules = (container) => {
      const rows = container.querySelectorAll("[data-rule-row]");
      const weekly = [];
      const seenDays = new Set();

      for (const row of rows) {
        const day = Number(row.querySelector("[name='rule_day']").value);
        const start = row.querySelector("[name='rule_start']").value;
        const end = row.querySelector("[name='rule_end']").value;
        const slotDuration = Number(row.querySelector("[name='rule_duration']").value);
        const bStart = row.querySelector("[name='rule_break_start']")?.value || "";
        const bEnd = row.querySelector("[name='rule_break_end']")?.value || "";

        if (seenDays.has(day)) {
          throw new Error(`Duplicate day of week selected (${DAYS[day]}). Each weekday can only have one working period.`);
        }
        seenDays.add(day);

        if (start >= end) {
          throw new Error(`Start time (${start}) must be earlier than end time (${end}) for ${DAYS[day]}.`);
        }

        const breaks = [];
        if (bStart || bEnd) {
          if (!bStart || !bEnd) {
            throw new Error(`Both break start and break end time must be specified for ${DAYS[day]}.`);
          }
          if (bStart >= bEnd) {
            throw new Error(`Break start time (${bStart}) must be earlier than break end time (${bEnd}) for ${DAYS[day]}.`);
          }
          if (bStart < start || bEnd > end) {
            throw new Error(`Break (${bStart} – ${bEnd}) must fall within working hours (${start} – ${end}) for ${DAYS[day]}.`);
          }
          breaks.push({ start: bStart, end: bEnd });
        }

        weekly.push({ day, start, end, slotDuration, breaks });
      }

      if (!weekly.length) {
        throw new Error("Please configure at least one working period.");
      }

      return weekly;
    };

    // Add rule row in create/replace form
    document.querySelector("[data-add-rule]")?.addEventListener("click", () => {
      const container = document.querySelector("[data-rules-container]");
      if (!container) return;
      const tempDiv = document.createElement("div");
      tempDiv.innerHTML = createRuleRowHtml();
      const newRow = tempDiv.firstElementChild;
      newRow.querySelector("[data-remove-rule]").addEventListener("click", () => {
        const rows = container.querySelectorAll("[data-rule-row]");
        if (rows.length > 1) {
          newRow.remove();
        } else {
          showToast("At least one working period is required.", "warning");
        }
      });
      container.appendChild(newRow);
    });

    // Bind existing remove rule buttons in create/replace form
    document.querySelectorAll("[data-rules-container] [data-remove-rule]").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        const rows = document.querySelectorAll("[data-rules-container] [data-rule-row]");
        if (rows.length > 1) {
          e.target.closest("[data-rule-row]").remove();
        } else {
          showToast("At least one working period is required.", "warning");
        }
      });
    });

    // Submit Create/Replace Schedule form
    document.querySelector("[data-create-schedule-form]")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const container = document.querySelector("[data-rules-container]");
      try {
        const weekly = extractWeeklyRules(container);
        await api.post(`/doctors/${doctor._id}/schedules`, { weekly });
        showToast(activeSchedule ? "Doctor schedule replaced successfully." : "Schedule created successfully.");
        loadDoctorSchedule(doctor._id, currentDate);
      } catch (err) {
        showToast(err.message || "Failed to save schedule", "error");
      }
    });

    // ─────────────────────────────────────────────────────────────
    // Edit Existing Schedule Modal Workflow
    // ─────────────────────────────────────────────────────────────
    document.querySelector("[data-action='edit-schedule']")?.addEventListener("click", () => {
      if (!activeSchedule) return;

      const weeklyRules = (activeSchedule.weekly && activeSchedule.weekly.length)
        ? [...activeSchedule.weekly].sort((a, b) => a.day - b.day)
        : [{ day: 1, start: "09:00", end: "17:00", slotDuration: 30, breaks: [] }];

      modalContainer.innerHTML = `
        <div class="admin-modal-backdrop" data-modal-close>
          <div class="admin-modal-content" onclick="event.stopPropagation()" style="max-width:760px;width:95%;">
            <div class="admin-modal-header">
              <div>
                <h3 style="margin:0;">Edit Doctor Schedule</h3>
                <small style="color:var(--muted);">Modify weekly working periods, hours and breaks for ${esc(doctor.userId?.name || "Doctor")}</small>
              </div>
              <button class="admin-modal-close" data-modal-close>&times;</button>
            </div>
            <form data-edit-schedule-form class="admin-form" style="display:flex;flex-direction:column;gap:16px;">
              <div data-edit-rules-container style="display:flex;flex-direction:column;gap:12px;">
                ${weeklyRules.map((rule) => createRuleRowHtml(rule)).join("")}
              </div>

              <div>
                <button type="button" class="admin-action-btn" data-edit-add-rule>+ Add another day</button>
              </div>

              <div class="form-actions" style="margin-top:8px;">
                <button type="button" class="admin-button secondary" data-modal-close>Cancel</button>
                <button type="submit" class="admin-button primary" data-edit-submit-btn>Save changes</button>
              </div>
            </form>
          </div>
        </div>
      `;

      modalContainer.querySelectorAll("[data-modal-close]").forEach((c) => c.addEventListener("click", () => { modalContainer.innerHTML = ""; }));

      const editRulesContainer = modalContainer.querySelector("[data-edit-rules-container]");

      // Bind remove buttons in edit modal
      const bindEditRemoveBtns = () => {
        editRulesContainer.querySelectorAll("[data-remove-rule]").forEach((btn) => {
          btn.onclick = (e) => {
            const rows = editRulesContainer.querySelectorAll("[data-rule-row]");
            if (rows.length > 1) {
              e.target.closest("[data-rule-row]").remove();
            } else {
              showToast("At least one working period is required.", "warning");
            }
          };
        });
      };
      bindEditRemoveBtns();

      // Add another day inside edit modal
      modalContainer.querySelector("[data-edit-add-rule]").addEventListener("click", () => {
        const tempDiv = document.createElement("div");
        tempDiv.innerHTML = createRuleRowHtml();
        const newRow = tempDiv.firstElementChild;
        editRulesContainer.appendChild(newRow);
        bindEditRemoveBtns();
      });

      // Submit Edit Schedule
      modalContainer.querySelector("[data-edit-schedule-form]").addEventListener("submit", async (e) => {
        e.preventDefault();
        const submitBtn = modalContainer.querySelector("[data-edit-submit-btn]");
        submitBtn.disabled = true;
        try {
          const weekly = extractWeeklyRules(editRulesContainer);
          await api.patch(`/doctors/${doctor._id}/schedules/${activeSchedule._id}`, { weekly });
          showToast("Schedule updated successfully.");
          modalContainer.innerHTML = "";
          loadDoctorSchedule(doctor._id, currentDate);
        } catch (err) {
          showToast(err.message || "Failed to update schedule", "error");
          submitBtn.disabled = false;
        }
      });
    });

    // Add Exception button
    document.querySelector("[data-action='add-exception']")?.addEventListener("click", () => {
      if (!activeSchedule) return;
      modalContainer.innerHTML = `
        <div class="admin-modal-backdrop" data-modal-close>
          <div class="admin-modal-content" onclick="event.stopPropagation()" style="max-width:480px;">
            <div class="admin-modal-header">
              <h3>Add Blocked Availability / Leave</h3>
              <button class="admin-modal-close" data-modal-close>&times;</button>
            </div>
            <form data-exception-form class="admin-form" style="grid-template-columns:1fr;">
              <label class="admin-field">
                <span>Date <b aria-hidden="true">*</b></span>
                <input type="date" name="date" required value="${new Date().toISOString().slice(0, 10)}" />
              </label>
              <label class="admin-field">
                <span>Exception Type <b aria-hidden="true">*</b></span>
                <select name="type" data-exception-type>
                  <option value="LEAVE">Doctor Leave (Full Day Blocked)</option>
                  <option value="HOLIDAY">Hospital Holiday (Full Day Blocked)</option>
                  <option value="CUSTOM_HOURS">Custom Working Hours</option>
                </select>
              </label>
              <div data-custom-hours-fields style="display:none;grid-template-columns:1fr 1fr;gap:10px;">
                <label class="admin-field">
                  <span>Start Time</span>
                  <input type="time" name="start" value="10:00" />
                </label>
                <label class="admin-field">
                  <span>End Time</span>
                  <input type="time" name="end" value="14:00" />
                </label>
              </div>
              <div class="form-actions">
                <button type="button" class="admin-button secondary" data-modal-close>Cancel</button>
                <button type="submit" class="admin-button primary">Add exception</button>
              </div>
            </form>
          </div>
        </div>
      `;
      modalContainer.querySelectorAll("[data-modal-close]").forEach((c) => c.addEventListener("click", () => { modalContainer.innerHTML = ""; }));

      const typeSelect = modalContainer.querySelector("[data-exception-type]");
      const customHours = modalContainer.querySelector("[data-custom-hours-fields]");
      typeSelect?.addEventListener("change", () => {
        customHours.style.display = typeSelect.value === "CUSTOM_HOURS" ? "grid" : "none";
      });

      modalContainer.querySelector("[data-exception-form]").addEventListener("submit", async (e) => {
        e.preventDefault();
        const fd = new FormData(e.target);
        const type = fd.get("type");
        const date = new Date(fd.get("date")).toISOString();
        const newException = { date, type };
        if (type === "CUSTOM_HOURS") {
          newException.start = fd.get("start");
          newException.end = fd.get("end");
        }

        const updatedExceptions = [...(activeSchedule.exceptions || []), newException];
        try {
          await api.patch(`/doctors/${doctor._id}/schedules/${activeSchedule._id}`, { exceptions: updatedExceptions });
          showToast("Schedule exception added.");
          modalContainer.innerHTML = "";
          loadDoctorSchedule(doctor._id, currentDate);
        } catch (err) {
          showToast(err.message || "Failed to add exception", "error");
        }
      });
    });

    // Remove exception
    document.querySelectorAll("[data-action='delete-exception']").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const idx = Number(btn.dataset.index);
        if (confirm("Remove this schedule exception?")) {
          const updatedExceptions = (activeSchedule.exceptions || []).filter((_, i) => i !== idx);
          try {
            await api.patch(`/doctors/${doctor._id}/schedules/${activeSchedule._id}`, { exceptions: updatedExceptions });
            showToast("Exception removed.");
            loadDoctorSchedule(doctor._id, currentDate);
          } catch (err) {
            showToast(err.message || "Failed to remove exception", "error");
          }
        }
      });
    });

    // Toggle schedule active
    document.querySelector("[data-action='toggle-schedule-active']")?.addEventListener("click", async (e) => {
      const isActive = e.target.dataset.active === "true";
      const newActive = !isActive;
      if (confirm(`Are you sure you want to ${newActive ? "activate" : "deactivate"} this schedule?`)) {
        try {
          if (!newActive) {
            await api.delete(`/doctors/${doctor._id}/schedules/${activeSchedule._id}`);
          } else {
            await api.patch(`/doctors/${doctor._id}/schedules/${activeSchedule._id}`, { isActive: true });
          }
          showToast(`Schedule ${newActive ? "activated" : "deactivated"}.`);
          loadDoctorSchedule(doctor._id, currentDate);
        } catch (err) {
          showToast(err.message || "Failed to update schedule status", "error");
        }
      }
    });
  };

  docSelect?.addEventListener("change", (e) => {
    loadDoctorSchedule(e.target.value);
  });

  // Initial load
  const initialId = initialDoctorId || docSelect?.value;
  if (initialId) {
    loadDoctorSchedule(initialId);
  }
};
