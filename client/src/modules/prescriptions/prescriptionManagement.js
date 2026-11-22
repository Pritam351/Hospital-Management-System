import { api } from "../../core/api/apiClient.js";
import { showToast } from "../../components/common/Toast.js";
import { statusBadge } from "../../components/common/Table.js";

const esc = (val = "") =>
  String(val ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

export const renderPrescriptionsView = (prescriptions = [], role = "DOCTOR") => {
  return `
    <section class="page-heading">
      <div>
        <h2>Prescription Management</h2>
        <p>Review hospital prescription records, track medication orders and print clinical prescriptions.</p>
      </div>
    </section>

    <section class="data-panel">
      <div class="admin-toolbar" style="display:flex;flex-wrap:wrap;gap:12px;justify-content:space-between;align-items:center;">
        <div class="table-search" style="margin-bottom:0;flex:1;min-width:260px;">
          <input type="search" placeholder="Search by prescription number, patient or medicine..." data-rx-search />
        </div>
        <div class="admin-filters">
          <select data-rx-status-filter>
            <option value="ALL">All Statuses</option>
            <option value="DRAFT">Draft</option>
            <option value="SIGNED">Signed</option>
            <option value="ACTIVE">Active</option>
            <option value="PARTIALLY_DISPENSED">Partially Dispensed</option>
            <option value="DISPENSED">Dispensed</option>
          </select>
        </div>
      </div>

      <div data-rx-table-wrapper style="margin-top:16px;">
        ${renderPrescriptionsTable(prescriptions, role)}
      </div>
    </section>

    <div data-rx-modal-container></div>
  `;
};

export const renderPrescriptionsTable = (prescriptions = [], role = "DOCTOR") => {
  if (!prescriptions.length) {
    return `
      <section class="admin-state">
        <h2>No prescriptions found</h2>
        <p>No prescription records match the selected search or filter criteria.</p>
      </section>
    `;
  }

  return `
    <div class="table-scroll">
      <table class="data-table">
        <thead>
          <tr>
            <th>Rx Number</th>
            <th>Date</th>
            <th>Patient</th>
            <th>MRN</th>
            <th>Prescribing Doctor</th>
            <th>Items</th>
            <th>Status</th>
            <th style="text-align:right">Actions</th>
          </tr>
        </thead>
        <tbody>
          ${prescriptions
            .map((rx) => {
              const p = rx.patientId || {};
              const pName = `${p.firstName || ""} ${p.lastName || ""}`.trim() || "Patient";
              const d = rx.doctorId || {};
              const dName = d.userId?.name || "Doctor";
              const itemCount = (rx.items || []).length;
              const dateStr = rx.createdAt ? new Date(rx.createdAt).toLocaleDateString([], { month: "short", day: "numeric", year: "numeric" }) : "—";

              return `
                <tr data-rx-row="${rx._id}">
                  <td><code>${esc(rx.prescriptionNumber || "—")}</code></td>
                  <td>${dateStr}</td>
                  <td><strong>${esc(pName)}</strong></td>
                  <td><code>${esc(p.mrn || "—")}</code></td>
                  <td>Dr. ${esc(dName)} <small style="color:var(--muted);">(${esc(d.specialisation || "General")})</small></td>
                  <td>
                    <span style="font-weight:600;">${itemCount}</span> medicines
                    <small style="color:var(--muted);display:block;">${(rx.items || []).slice(0, 2).map((i) => esc(i.medicineName)).join(", ")}${itemCount > 2 ? "…" : ""}</small>
                  </td>
                  <td>${statusBadge(rx.status)}</td>
                  <td style="text-align:right;">
                    <div style="display:inline-flex;gap:6px;justify-content:flex-end;">
                      <button type="button" class="admin-action-btn" data-action="print-rx" data-id="${rx._id}" title="Print or view printable prescription">🖨 Print</button>
                      ${
                        role === "DOCTOR" && rx.status === "DRAFT"
                          ? `<button type="button" class="admin-action-btn" data-action="sign-rx" data-id="${rx._id}" style="color:#25835A;border-color:#25835A;">Sign</button>`
                          : ""
                      }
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

export const bindPrescriptionsView = (prescriptions = [], role = "DOCTOR", onRefresh = () => {}) => {
  let currentFilter = "ALL";
  let currentSearch = "";

  const tableWrapper = document.querySelector("[data-rx-table-wrapper]");
  const searchInput = document.querySelector("[data-rx-search]");
  const statusFilter = document.querySelector("[data-rx-status-filter]");
  const modalContainer = document.querySelector("[data-rx-modal-container]");

  const applyFilters = () => {
    let filtered = [...prescriptions];
    if (currentFilter !== "ALL") {
      filtered = filtered.filter((r) => r.status === currentFilter);
    }
    if (currentSearch) {
      const q = currentSearch.toLowerCase();
      filtered = filtered.filter((r) => {
        const p = r.patientId || {};
        const pName = `${p.firstName || ""} ${p.lastName || ""}`.toLowerCase();
        const mrn = (p.mrn || "").toLowerCase();
        const rxNum = (r.prescriptionNumber || "").toLowerCase();
        const medNames = (r.items || []).map((i) => (i.medicineName || "").toLowerCase()).join(" ");
        return pName.includes(q) || mrn.includes(q) || rxNum.includes(q) || medNames.includes(q);
      });
    }
    if (tableWrapper) {
      tableWrapper.innerHTML = renderPrescriptionsTable(filtered, role);
      bindActions();
    }
  };

  const bindActions = () => {
    // Print Rx
    document.querySelectorAll('[data-action="print-rx"]').forEach((btn) => {
      btn.addEventListener("click", () => {
        const rxId = btn.getAttribute("data-id");
        const rx = prescriptions.find((r) => r._id === rxId);
        if (rx) {
          openPrescriptionPrintModal(rx, rx.patientId || {});
        }
      });
    });

    // Sign Rx
    document.querySelectorAll('[data-action="sign-rx"]').forEach((btn) => {
      btn.addEventListener("click", async () => {
        const rxId = btn.getAttribute("data-id");
        try {
          await api.patch(`/prescriptions/${rxId}/sign`, {});
          showToast("Prescription signed successfully", "success");
          onRefresh();
        } catch (err) {
          showToast(err.message, "error");
        }
      });
    });
  };

  searchInput?.addEventListener("input", (e) => {
    currentSearch = e.target.value.trim();
    applyFilters();
  });

  statusFilter?.addEventListener("change", (e) => {
    currentFilter = e.target.value;
    applyFilters();
  });

  bindActions();
};

export const openPrescriptionPrintModal = (prescription, patient = {}) => {
  const modalId = "rx-print-modal";
  let existing = document.getElementById(modalId);
  if (existing) existing.remove();

  const doctor = prescription.doctorId || {};
  const doctorName = doctor.userId?.name || "Attending Physician";
  const doctorReg = doctor.registrationNumber || "MED-REG";
  const doctorSpec = doctor.specialisation || "General Medicine";

  const hospital = prescription.hospitalId || {};
  const hospName = hospital.name || "MEDCORE HOSPITAL";
  const hospPhone = hospital.phone || "+91 (0) 11 2345 6789";
  const hospAddress = hospital.address ? `${hospital.address.city || ""}, ${hospital.address.state || ""}` : "Hospital Campus";

  const pName = `${patient.firstName || ""} ${patient.lastName || ""}`.trim() || "Patient";
  const pAge = patient.dateOfBirth
    ? `${new Date().getFullYear() - new Date(patient.dateOfBirth).getFullYear()} Yrs`
    : "—";

  const items = prescription.items || [];
  const dateStr = prescription.createdAt
    ? new Date(prescription.createdAt).toLocaleDateString([], { month: "short", day: "numeric", year: "numeric" })
    : new Date().toLocaleDateString();

  const modal = document.createElement("div");
  modal.id = modalId;
  modal.className = "modal-backdrop rx-print-backdrop";
  modal.style.zIndex = "1200";

  modal.innerHTML = `
    <div class="modal-card rx-print-container" style="max-width:760px;width:95vw;padding:0;overflow:hidden;background:#fff;border-radius:8px;">
      <!-- Screen Toolbar (hidden in print) -->
      <div class="no-print" style="padding:12px 18px;background:var(--secondary-surface,#F0F4F6);border-bottom:1px solid var(--border);display:flex;justify-content:space-between;align-items:center;">
        <div>
          <strong style="color:var(--text-primary);font-size:14px;">Printable Clinical Prescription</strong>
          <span style="font-size:12px;color:var(--muted);margin-left:8px;">(${esc(prescription.prescriptionNumber || "")})</span>
        </div>
        <div style="display:flex;gap:8px;">
          <button type="button" class="admin-button primary" data-exec-print style="font-size:13px;padding:6px 14px;">🖨 Print / Save PDF</button>
          <button type="button" class="admin-button secondary" data-close-print style="font-size:13px;padding:6px 12px;">✕ Close</button>
        </div>
      </div>

      <!-- Printable Sheet -->
      <div class="printable-prescription-sheet" style="padding:32px 36px;font-family:'Inter',system-ui,sans-serif;color:#172C3A;background:#fff;">
        <!-- Header -->
        <header style="border-bottom:2px solid #164E63;padding-bottom:16px;margin-bottom:20px;display:flex;justify-content:space-between;align-items:flex-start;">
          <div>
            <h2 style="margin:0;font-size:20px;color:#164E63;letter-spacing:-0.02em;font-weight:700;">${esc(hospName)}</h2>
            <p style="margin:3px 0 0;font-size:12px;color:#667785;">${esc(hospAddress)} • Tel: ${esc(hospPhone)}</p>
            <p style="margin:1px 0 0;font-size:11px;color:#8998A5;">Accredited Healthcare Facility • MEDCORE HMS</p>
          </div>
          <div style="text-align:right;">
            <div style="font-size:14px;font-weight:700;color:#172C3A;">Dr. ${esc(doctorName)}</div>
            <div style="font-size:12px;color:#667785;">${esc(doctorSpec)}</div>
            <div style="font-size:11px;color:#8998A5;">Reg No: <strong>${esc(doctorReg)}</strong></div>
          </div>
        </header>

        <!-- Patient Demographics Bar -->
        <section style="background:#F5F8FA;border:1px solid #DCE4EA;border-radius:6px;padding:12px 16px;margin-bottom:24px;display:flex;flex-wrap:wrap;justify-content:space-between;gap:12px;font-size:13px;">
          <div>
            <span>Patient: <strong>${esc(pName)}</strong></span>
            <span style="margin:0 8px;color:#8998A5;">|</span>
            <span>MRN: <code>${esc(patient.mrn || "—")}</code></span>
            <span style="margin:0 8px;color:#8998A5;">|</span>
            <span>Gender: ${esc(patient.gender || "—")}</span>
            <span style="margin:0 8px;color:#8998A5;">|</span>
            <span>Age: ${pAge}</span>
          </div>
          <div style="color:#667785;">
            <span>Date: <strong>${dateStr}</strong></span>
            <span style="margin:0 8px;color:#8998A5;">|</span>
            <span>Rx No: <code>${esc(prescription.prescriptionNumber || "—")}</code></span>
          </div>
        </section>

        <!-- Rx Symbol -->
        <div style="font-size:26px;font-family:serif;font-weight:bold;color:#164E63;margin-bottom:12px;">℞</div>

        <!-- Medicines Table -->
        <table style="width:100%;border-collapse:collapse;margin-bottom:24px;font-size:13px;">
          <thead>
            <tr style="border-bottom:1.5px solid #164E63;background:#EAF3F6;text-align:left;">
              <th style="padding:8px 10px;color:#164E63;">#</th>
              <th style="padding:8px 10px;color:#164E63;">Medicine Name & Strength</th>
              <th style="padding:8px 10px;color:#164E63;">Dosage</th>
              <th style="padding:8px 10px;color:#164E63;">Frequency</th>
              <th style="padding:8px 10px;color:#164E63;">Duration</th>
              <th style="padding:8px 10px;color:#164E63;">Route</th>
              <th style="padding:8px 10px;color:#164E63;">Qty</th>
              <th style="padding:8px 10px;color:#164E63;">Directions</th>
            </tr>
          </thead>
          <tbody>
            ${items
              .map(
                (item, idx) => `
              <tr style="border-bottom:1px solid #DCE4EA;">
                <td style="padding:10px 10px;color:#8998A5;">${idx + 1}</td>
                <td style="padding:10px 10px;">
                  <strong style="color:#172C3A;font-size:13px;">${esc(item.medicineName)}</strong>
                  ${item.strength ? `<span style="font-size:12px;color:#667785;margin-left:4px;">${esc(item.strength)}</span>` : ""}
                </td>
                <td style="padding:10px 10px;">${esc(item.dosage)}</td>
                <td style="padding:10px 10px;">${esc(item.frequency)}</td>
                <td style="padding:10px 10px;">${esc(item.duration)}</td>
                <td style="padding:10px 10px;">${esc(item.route || "ORAL")}</td>
                <td style="padding:10px 10px;">${item.quantity || 1}</td>
                <td style="padding:10px 10px;color:#667785;font-style:italic;">${esc(item.instructions || "After meals")}</td>
              </tr>
            `
              )
              .join("")}
          </tbody>
        </table>

        <!-- Advice & General Notes -->
        ${
          prescription.notes
            ? `
          <div style="background:#F5F8FA;border-left:3px solid #164E63;padding:10px 14px;margin-bottom:32px;font-size:12px;border-radius:0 4px 4px 0;">
            <strong style="color:#164E63;display:block;margin-bottom:2px;">Physician Advice / Instructions:</strong>
            <p style="margin:0;color:#667785;">${esc(prescription.notes)}</p>
          </div>
        `
            : ""
        }

        <!-- Footer & Signatures -->
        <footer style="margin-top:40px;display:flex;justify-content:space-between;align-items:flex-end;padding-top:16px;">
          <div style="font-size:11px;color:#8998A5;max-width:320px;">
            <p style="margin:0;">• Valid for 30 days from issue date unless specified otherwise.</p>
            <p style="margin:2px 0 0;">• Generated through MEDCORE HMS Clinical System.</p>
          </div>
          <div style="text-align:center;min-width:180px;">
            <div style="border-bottom:1px solid #172C3A;width:160px;margin:0 auto 6px;"></div>
            <strong style="font-size:13px;color:#172C3A;display:block;">Dr. ${esc(doctorName)}</strong>
            <small style="font-size:11px;color:#8998A5;">Authorized Medical Practitioner</small>
            ${prescription.signedAt ? `<div style="font-size:10px;color:#25835A;margin-top:2px;">Digitally Signed: ${new Date(prescription.signedAt).toLocaleDateString()}</div>` : ""}
          </div>
        </footer>
      </div>
    </div>
  `;

  document.body.appendChild(modal);

  modal.querySelector("[data-close-print]")?.addEventListener("click", () => modal.remove());
  modal.addEventListener("click", (e) => {
    if (e.target === modal) modal.remove();
  });

  modal.querySelector("[data-exec-print]")?.addEventListener("click", () => {
    window.print();
  });
};
