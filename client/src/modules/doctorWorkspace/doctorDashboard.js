import { api } from "../../core/api/apiClient.js";
import { showToast } from "../../components/common/Toast.js";
import { statusBadge } from "../../components/common/Table.js";
import { openConsultationModal } from "./consultationWorkflow.js";
import { openEmrHistoryModal } from "../emr/emrHistory.js";

const esc = (val = "") =>
  String(val ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

export const renderDoctorDashboard = (appointments = [], user = {}) => {
  // Use Asia/Kolkata (UTC+05:30) local calendar date for hospital operations
  const now = new Date();
  const istOffset = 5.5 * 60 * 60 * 1000;
  const localNow = new Date(now.getTime() + istOffset);
  const todayStr = localNow.toISOString().slice(0, 10);

  // Helper to extract Asia/Kolkata calendar date from appointment startAt
  const getApptLocalDate = (startAt) => {
    if (!startAt) return "";
    const d = new Date(startAt);
    if (Number.isNaN(d.getTime())) return "";
    return new Date(d.getTime() + istOffset).toISOString().slice(0, 10);
  };

  // Today's appointments: scheduled for current local date, excluding CANCELLED and NO_SHOW
  const todayAppts = appointments.filter(
    (a) =>
      getApptLocalDate(a.startAt) === todayStr &&
      !["CANCELLED", "NO_SHOW"].includes(a.status)
  );

  const waitingCount = appointments.filter((a) => a.status === "CHECKED_IN").length;
  const inProgressCount = appointments.filter((a) => a.status === "IN_PROGRESS").length;
  const completedCount = appointments.filter((a) => a.status === "COMPLETED").length;
  const confirmedCount = appointments.filter((a) => a.status === "CONFIRMED").length;

  return `
    <section class="page-heading">
      <div>
        <h2>Doctor Clinical Workspace</h2>
        <p>Review your clinical consultations, manage patient encounters, vitals, EMR records and prescriptions.</p>
      </div>
      <div style="display:flex;gap:8px;">
        <button class="admin-button secondary" data-doc-refresh-btn title="Refresh appointments">Refresh</button>
      </div>
    </section>

    <section class="metric-grid">
      <article class="metric">
        <span>Today's Appointments</span>
        <strong>${todayAppts.length}</strong>
      </article>
      <article class="metric" style="border-left:3px solid var(--warning);">
        <span style="color:var(--warning);font-weight:600;">Waiting / Checked-In</span>
        <strong style="color:var(--warning);">${waitingCount}</strong>
      </article>
      <article class="metric" style="border-left:3px solid var(--info, #2878B5);">
        <span style="color:var(--info, #2878B5);font-weight:600;">In Consultation</span>
        <strong style="color:var(--info, #2878B5);">${inProgressCount}</strong>
      </article>
      <article class="metric" style="border-left:3px solid var(--success);">
        <span style="color:var(--success);font-weight:600;">Completed Consultations</span>
        <strong style="color:var(--success);">${completedCount}</strong>
      </article>
    </section>

    <section class="data-panel" style="margin-top:20px;">
      <div class="admin-toolbar" style="display:flex;flex-wrap:wrap;gap:12px;justify-content:space-between;align-items:center;">
        <div class="table-search" style="margin-bottom:0;flex:1;min-width:260px;">
          <input type="search" placeholder="Search patient by name, MRN or reason..." data-doc-search />
        </div>
        <div class="tab-group" style="display:inline-flex;gap:4px;background:var(--secondary-surface,#F0F4F6);padding:4px;border-radius:6px;" data-doc-status-tabs>
          <button type="button" class="tab-btn active" data-filter="ALL" style="padding:6px 12px;border:none;background:var(--surface,#fff);border-radius:4px;cursor:pointer;font-weight:500;font-size:13px;">All</button>
          <button type="button" class="tab-btn" data-filter="CHECKED_IN" style="padding:6px 12px;border:none;background:transparent;border-radius:4px;cursor:pointer;font-size:13px;">Waiting (${waitingCount})</button>
          <button type="button" class="tab-btn" data-filter="IN_PROGRESS" style="padding:6px 12px;border:none;background:transparent;border-radius:4px;cursor:pointer;font-size:13px;">In-Progress (${inProgressCount})</button>
          <button type="button" class="tab-btn" data-filter="CONFIRMED" style="padding:6px 12px;border:none;background:transparent;border-radius:4px;cursor:pointer;font-size:13px;">Confirmed (${confirmedCount})</button>
          <button type="button" class="tab-btn" data-filter="COMPLETED" style="padding:6px 12px;border:none;background:transparent;border-radius:4px;cursor:pointer;font-size:13px;">Completed</button>
        </div>
      </div>

      <div data-doc-table-wrapper style="margin-top:16px;">
        ${renderDoctorAppointmentsTable(appointments)}
      </div>
    </section>

    <div data-doc-modal-container></div>
  `;
};

export const renderDoctorAppointmentsTable = (appointments = []) => {
  if (!appointments.length) {
    return `
      <section class="admin-state">
        <h2>No patient appointments found</h2>
        <p>There are no appointments assigned to you matching the selected filter criteria.</p>
      </section>
    `;
  }

  return `
    <div class="table-scroll">
      <table class="data-table">
        <thead>
          <tr>
            <th>Time Slot</th>
            <th>Patient Name</th>
            <th>MRN</th>
            <th>Contact</th>
            <th>Visit Reason</th>
            <th>Status</th>
            <th style="text-align:right">Clinical Actions</th>
          </tr>
        </thead>
        <tbody>
          ${appointments
            .map((appt) => {
              const patient = appt.patientId || {};
              const pName = `${patient.firstName || ""} ${patient.lastName || ""}`.trim() || "Patient";
              const time = appt.startAt ? new Date(appt.startAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "—";
              const date = appt.startAt ? new Date(appt.startAt).toLocaleDateString([], { month: "short", day: "numeric" }) : "";

              return `
                <tr data-appt-row="${appt._id}">
                  <td>
                    <div style="font-weight:600;color:var(--text-primary);">${time}</div>
                    <small style="color:var(--muted);">${date}</small>
                  </td>
                  <td>
                    <div style="font-weight:600;">${esc(pName)}</div>
                    <small style="color:var(--muted);">${esc(patient.gender || "—")}${patient.dateOfBirth ? ` • ${new Date().getFullYear() - new Date(patient.dateOfBirth).getFullYear()}y` : ""}</small>
                  </td>
                  <td><code>${esc(patient.mrn || "—")}</code></td>
                  <td>${esc(patient.phone || "—")}</td>
                  <td>${esc(appt.reason || "General Consultation")}</td>
                  <td>${statusBadge(appt.status)}</td>
                  <td style="text-align:right;">
                    <div style="display:inline-flex;gap:6px;justify-content:flex-end;">
                      ${
                        appt.status === "CHECKED_IN"
                          ? `<button type="button" class="admin-action-btn" style="background:var(--primary);color:#fff;border-color:var(--primary);" data-action="start-consult" data-id="${appt._id}" title="Start patient consultation">Start Consultation</button>`
                          : appt.status === "IN_PROGRESS"
                          ? `<button type="button" class="admin-action-btn" style="background:#D97706;color:#fff;border-color:#D97706;" data-action="resume-consult" data-id="${appt._id}" title="Resume active consultation">Resume</button>`
                          : appt.status === "COMPLETED"
                          ? `<button type="button" class="admin-action-btn" data-action="view-summary" data-id="${appt._id}" title="Review completed consultation and prescription">View Record</button>`
                          : ""
                      }
                      <button type="button" class="admin-action-btn" data-action="view-history" data-patient-id="${patient._id || ""}" title="View patient medical history and prior encounters">EMR History</button>
                    </div>
                  </td>
                </tr>
              `;
            })
            .join("")}
        </tbody>
      </table>
    </div>
  `;
};

export const bindDoctorDashboard = (appointments = [], user = {}, onRefresh = () => {}) => {
  let currentFilter = "ALL";
  let currentSearch = "";

  const tableWrapper = document.querySelector("[data-doc-table-wrapper]");
  const searchInput = document.querySelector("[data-doc-search]");
  const modalContainer = document.querySelector("[data-doc-modal-container]");

  const applyFilters = () => {
    let filtered = [...appointments];
    if (currentFilter !== "ALL") {
      filtered = filtered.filter((a) => a.status === currentFilter);
    }
    if (currentSearch) {
      const q = currentSearch.toLowerCase();
      filtered = filtered.filter((a) => {
        const p = a.patientId || {};
        const pName = `${p.firstName || ""} ${p.lastName || ""}`.toLowerCase();
        const mrn = (p.mrn || "").toLowerCase();
        const reason = (a.reason || "").toLowerCase();
        return pName.includes(q) || mrn.includes(q) || reason.includes(q);
      });
    }
    if (tableWrapper) {
      tableWrapper.innerHTML = renderDoctorAppointmentsTable(filtered);
      bindTableActions();
    }
  };

  const bindTableActions = () => {
    // 1. Start Consultation (for CHECKED_IN)
    document.querySelectorAll('[data-action="start-consult"]').forEach((btn) => {
      btn.addEventListener("click", async () => {
        const apptId = btn.getAttribute("data-id");
        const appt = appointments.find((a) => a._id === apptId);
        if (!appt) return;

        btn.disabled = true;
        btn.textContent = "Starting…";
        try {
          // Create or retrieve active encounter
          let encounter;
          try {
            const res = await api.post("/encounters", {
              appointmentId: apptId,
              chiefComplaint: appt.reason || "General Consultation",
              symptoms: [],
              medicalHistory: "",
              allergies: [],
            });
            encounter = res.encounter;
            showToast("Consultation started successfully", "info");
          } catch (err) {
            // If already created or in-progress, fetch existing encounter
            const encList = await api.get(`/encounters?appointmentId=${apptId}`);
            encounter = (encList.encounters || [])[0];
            if (!encounter) throw err;
          }

          if (modalContainer && encounter) {
            openConsultationModal(modalContainer, encounter, appt, () => {
              onRefresh();
            });
          }
        } catch (err) {
          showToast(err.message, "error");
          btn.disabled = false;
          btn.textContent = "Start Consultation";
        }
      });
    });

    // 2. Resume Consultation (for IN_PROGRESS)
    document.querySelectorAll('[data-action="resume-consult"]').forEach((btn) => {
      btn.addEventListener("click", async () => {
        const apptId = btn.getAttribute("data-id");
        const appt = appointments.find((a) => a._id === apptId);
        if (!appt) return;

        btn.disabled = true;
        try {
          const encList = await api.get(`/encounters?appointmentId=${apptId}`);
          const encounter = (encList.encounters || [])[0];
          if (!encounter) {
            throw new Error("No active encounter record found for this consultation");
          }
          if (modalContainer) {
            openConsultationModal(modalContainer, encounter, appt, () => {
              onRefresh();
            });
          }
        } catch (err) {
          showToast(err.message, "error");
        } finally {
          btn.disabled = false;
        }
      });
    });

    // 3. View Record (for COMPLETED)
    document.querySelectorAll('[data-action="view-summary"]').forEach((btn) => {
      btn.addEventListener("click", async () => {
        const apptId = btn.getAttribute("data-id");
        const appt = appointments.find((a) => a._id === apptId);
        if (!appt) return;

        btn.disabled = true;
        try {
          const encList = await api.get(`/encounters?appointmentId=${apptId}`);
          const encounter = (encList.encounters || [])[0];
          if (!encounter) {
            throw new Error("Encounter record not found");
          }
          if (modalContainer) {
            openConsultationModal(modalContainer, encounter, appt, () => onRefresh(), true);
          }
        } catch (err) {
          showToast(err.message, "error");
        } finally {
          btn.disabled = false;
        }
      });
    });

    // 4. View EMR History
    document.querySelectorAll('[data-action="view-history"]').forEach((btn) => {
      btn.addEventListener("click", () => {
        const patientId = btn.getAttribute("data-patient-id");
        if (!patientId) {
          showToast("Patient record reference unavailable", "warning");
          return;
        }
        if (modalContainer) {
          openEmrHistoryModal(modalContainer, patientId);
        }
      });
    });
  };

  // Search input binding
  searchInput?.addEventListener("input", (e) => {
    currentSearch = e.target.value.trim();
    applyFilters();
  });

  // Status tabs binding
  document.querySelectorAll("[data-doc-status-tabs] .tab-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll("[data-doc-status-tabs] .tab-btn").forEach((b) => {
        b.classList.remove("active");
        b.style.background = "transparent";
      });
      btn.classList.add("active");
      btn.style.background = "var(--surface, #fff)";
      currentFilter = btn.getAttribute("data-filter") || "ALL";
      applyFilters();
    });
  });

  // Refresh button
  document.querySelector("[data-doc-refresh-btn]")?.addEventListener("click", onRefresh);

  bindTableActions();
};
