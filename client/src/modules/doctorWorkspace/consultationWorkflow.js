import { api } from "../../core/api/apiClient.js";
import { showToast } from "../../components/common/Toast.js";
import { statusBadge } from "../../components/common/Table.js";
import { openPrescriptionPrintModal } from "../prescriptions/prescriptionManagement.js";

const esc = (val = "") =>
  String(val ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

export const openConsultationModal = async (container, encounter, appointment, onComplete = () => {}, isReadOnly = false) => {
  container.innerHTML = `
    <div class="modal-backdrop" data-consult-backdrop>
      <div class="modal-card" style="max-width:960px;width:95vw;max-height:92vh;display:flex;flex-direction:column;padding:0;overflow:hidden;">
        <div style="padding:16px 20px;border-bottom:1px solid var(--border);display:flex;justify-content:space-between;align-items:center;background:var(--secondary-surface,#F0F4F6);">
          <div>
            <span style="font-size:11px;font-weight:700;letter-spacing:0.05em;color:var(--primary);text-transform:uppercase;">Clinical Consultation</span>
            <h3 style="margin:2px 0 0;font-size:18px;">${esc(encounter.encounterNumber || "Encounter")}</h3>
          </div>
          <div style="display:flex;align-items:center;gap:10px;">
            ${statusBadge(encounter.status)}
            <button type="button" class="admin-button secondary" data-consult-close style="padding:4px 10px;font-size:13px;">✕ Close</button>
          </div>
        </div>

        <div style="padding:20px;overflow-y:auto;flex:1;" data-consult-body>
          <div style="display:flex;justify-content:center;padding:40px 0;">
            <div class="spinner"></div>
          </div>
        </div>
      </div>
    </div>
  `;

  const backdrop = container.querySelector("[data-consult-backdrop]");
  const closeBtn = container.querySelector("[data-consult-close]");
  const bodyEl = container.querySelector("[data-consult-body]");

  const closeModal = () => {
    container.innerHTML = "";
  };

  closeBtn?.addEventListener("click", closeModal);
  backdrop?.addEventListener("click", (e) => {
    if (e.target === backdrop) closeModal();
  });

  // Fetch full details: Patient, Existing Medical Record, Prescriptions, Lab Orders, Medicines
  try {
    const patientId = encounter.patientId?._id || encounter.patientId;
    const [patientRes, medRecRes, rxRes, testsRes, medsRes, labOrdersRes] = await Promise.all([
      api.get(`/patients/${patientId}`).catch(() => ({ patient: encounter.patientId || {} })),
      api.get(`/medical-records?encounterId=${encounter._id}`).catch(() => ({ records: [] })),
      api.get(`/prescriptions?encounterId=${encounter._id}`).catch(() => ({ prescriptions: [] })),
      api.get(`/laboratory/tests?isActive=true`).catch(() => ({ tests: [] })),
      api.get(`/pharmacy/medicines`).catch(() => ({ medicines: [] })),
      api.get(`/laboratory/orders`).catch(() => ({ orders: [] })),
    ]);

    const patient = patientRes.patient || encounter.patientId || {};
    let medicalRecord = (medRecRes.records || [])[0] || null;
    let prescription = (rxRes.prescriptions || [])[0] || null;
    const availableTests = testsRes.tests || [];
    const availableMeds = medsRes.medicines || [];
    const existingLabOrders = (labOrdersRes.orders || []).filter(
      (o) => String(o.encounterId?._id || o.encounterId) === String(encounter._id)
    );

    renderConsultationContent(
      bodyEl,
      encounter,
      appointment,
      patient,
      medicalRecord,
      prescription,
      availableTests,
      availableMeds,
      existingLabOrders,
      isReadOnly,
      closeModal,
      onComplete
    );
  } catch (err) {
    bodyEl.innerHTML = `
      <section class="admin-state state-error">
        <h2>Unable to load consultation details</h2>
        <p>${esc(err.message)}</p>
        <button class="admin-button secondary" data-retry-load>Retry</button>
      </section>
    `;
    bodyEl.querySelector("[data-retry-load]")?.addEventListener("click", () => {
      openConsultationModal(container, encounter, appointment, onComplete, isReadOnly);
    });
  }
};

const renderLabOrdersTableRows = (orders = []) => {
  if (!orders.length) {
    return `<tr><td colspan="5" style="text-align:center;padding:20px;color:var(--muted);">No laboratory tests have been ordered for this encounter.</td></tr>`;
  }
  return orders
    .map(
      (o) => `
      <tr>
        <td><code>${esc(o.orderNumber || "—")}</code></td>
        <td>${(o.tests || []).map((t) => esc(t.name)).join(", ") || "—"}</td>
        <td><span style="font-weight:600;font-size:12px;color:${o.priority === "STAT" ? "#D14343" : o.priority === "URGENT" ? "#D97706" : "var(--text-secondary)"};">${esc(o.priority)}</span></td>
        <td>${o.orderedAt ? new Date(o.orderedAt).toLocaleString([], { dateStyle: "short", timeStyle: "short" }) : "—"}</td>
        <td>${statusBadge(o.status)}</td>
      </tr>
    `
    )
    .join("");
};

const renderConsultationContent = (
  container,
  encounter,
  appointment,
  patient,
  medicalRecord,
  prescription,
  availableTests,
  availableMeds,
  existingLabOrders,
  isReadOnly,
  closeModal,
  onComplete
) => {
  const pName = `${patient.firstName || ""} ${patient.lastName || ""}`.trim() || "Patient";
  const age = patient.dateOfBirth
    ? `${new Date().getFullYear() - new Date(patient.dateOfBirth).getFullYear()} yrs`
    : "—";

  const isSigned = encounter.status === "SIGNED" || encounter.status === "COMPLETED" || isReadOnly;
  const vitals = encounter.vitals || {};
  const diagnoses = medicalRecord?.diagnoses || [];
  const rxItems = prescription?.items || [];

  container.innerHTML = `
    <!-- Patient Profile Banner -->
    <div style="background:var(--secondary-surface,#F0F4F6);border:1px solid var(--border);border-radius:8px;padding:14px 18px;margin-bottom:18px;">
      <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:12px;">
        <div>
          <span style="font-size:12px;color:var(--muted);font-weight:600;text-transform:uppercase;">Patient Information</span>
          <div style="display:flex;align-items:center;gap:8px;margin-top:2px;">
            <strong style="font-size:16px;color:var(--text-primary);">${esc(pName)}</strong>
            <code>MRN: ${esc(patient.mrn || "—")}</code>
            <span style="font-size:12px;background:#fff;border:1px solid var(--border);padding:2px 6px;border-radius:4px;">${esc(patient.gender || "—")}</span>
            <span style="font-size:12px;background:#fff;border:1px solid var(--border);padding:2px 6px;border-radius:4px;">Age: ${age}</span>
            ${patient.bloodGroup ? `<span style="font-size:12px;background:#FCEEEE;color:#D14343;border:1px solid #FCEEEE;padding:2px 6px;border-radius:4px;font-weight:600;">Blood: ${esc(patient.bloodGroup)}</span>` : ""}
          </div>
        </div>
        <div style="text-align:right;font-size:12px;color:var(--text-secondary);">
          <div><strong>Appointment:</strong> ${appointment.startAt ? new Date(appointment.startAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "—"}</div>
          <div><strong>Reason:</strong> ${esc(appointment.reason || "General visit")}</div>
        </div>
      </div>
    </div>

    <!-- Navigation Tabs for Consultation Flow -->
    <div style="display:flex;gap:4px;border-bottom:2px solid var(--border);margin-bottom:18px;" data-consult-tabs>
      <button type="button" class="tab-btn active" data-tab="tab-clinical" style="padding:8px 16px;border:none;background:transparent;border-bottom:2px solid var(--primary);font-weight:600;color:var(--primary);cursor:pointer;">1. History & Complaints</button>
      <button type="button" class="tab-btn" data-tab="tab-vitals" style="padding:8px 16px;border:none;background:transparent;font-weight:600;color:var(--muted);cursor:pointer;">2. Vital Signs</button>
      <button type="button" class="tab-btn" data-tab="tab-emr" style="padding:8px 16px;border:none;background:transparent;font-weight:600;color:var(--muted);cursor:pointer;">3. Diagnosis & Plan</button>
      <button type="button" class="tab-btn" data-tab="tab-prescription" style="padding:8px 16px;border:none;background:transparent;font-weight:600;color:var(--muted);cursor:pointer;">4. Prescription (${rxItems.length})</button>
      <button type="button" class="tab-btn" data-tab="tab-lab" style="padding:8px 16px;border:none;background:transparent;font-weight:600;color:var(--muted);cursor:pointer;">5. Lab Orders (${existingLabOrders.length})</button>
    </div>

    <!-- TAB 1: Clinical History & Complaints -->
    <div id="tab-clinical" class="consult-tab-content">
      <form data-form-clinical class="admin-form" style="display:grid;grid-template-columns:1fr 1fr;gap:16px;">
        <div style="grid-column:1 / -1;">
          <label class="admin-field">
            <span>Chief Complaint *</span>
            <input type="text" name="chiefComplaint" value="${esc(encounter.chiefComplaint || appointment.reason || "")}" required ${isSigned ? "disabled" : ""} placeholder="e.g. Severe headache and high fever for 3 days" />
          </label>
        </div>
        <div>
          <label class="admin-field">
            <span>Symptoms (comma-separated)</span>
            <input type="text" name="symptoms" value="${esc((encounter.symptoms || []).join(", "))}" ${isSigned ? "disabled" : ""} placeholder="e.g. Fever, Fatigue, Cough" />
          </label>
        </div>
        <div>
          <label class="admin-field">
            <span>Known Allergies (comma-separated)</span>
            <input type="text" name="allergies" value="${esc((encounter.allergies || []).join(", "))}" ${isSigned ? "disabled" : ""} placeholder="e.g. Penicillin, Peanuts, Sulfa" />
          </label>
        </div>
        <div style="grid-column:1 / -1;">
          <label class="admin-field">
            <span>Relevant Medical & Surgical History</span>
            <textarea name="medicalHistory" rows="3" ${isSigned ? "disabled" : ""} placeholder="Past medical conditions, ongoing chronic treatments or surgeries...">${esc(encounter.medicalHistory || "")}</textarea>
          </label>
        </div>
        <div style="grid-column:1 / -1;">
          <label class="admin-field">
            <span>Physical Examination Findings & Clinical Notes</span>
            <textarea name="examinationNotes" rows="3" ${isSigned ? "disabled" : ""} placeholder="General appearance, chest examination, abdomen, ENT, etc.">${esc(encounter.examinationNotes || "")}</textarea>
          </label>
        </div>
        ${
          !isSigned
            ? `<div style="grid-column:1 / -1;display:flex;justify-content:flex-end;">
                <button type="submit" class="admin-button primary" data-save-clinical-btn>Save History & Complaints</button>
              </div>`
            : ""
        }
      </form>
    </div>

    <!-- TAB 2: Vital Signs -->
    <div id="tab-vitals" class="consult-tab-content" style="display:none;">
      <form data-form-vitals class="admin-form">
        <p style="color:var(--text-secondary);font-size:13px;margin:0 0 16px;">Record baseline physiological parameters for this encounter.</p>
        <div style="display:grid;grid-template-columns:repeat(auto-fit, minmax(180px, 1fr));gap:14px;">
          <label class="admin-field">
            <span>Blood Pressure</span>
            <input type="text" name="bloodPressure" value="${esc(vitals.bloodPressure || "")}" ${isSigned ? "disabled" : ""} placeholder="120/80 mmHg" />
          </label>
          <label class="admin-field">
            <span>Pulse / Heart Rate (bpm)</span>
            <input type="number" name="heartRate" min="30" max="250" value="${vitals.heartRate ?? ""}" ${isSigned ? "disabled" : ""} placeholder="72" />
          </label>
          <label class="admin-field">
            <span>Temperature (°F)</span>
            <input type="number" step="0.1" name="temperature" min="90" max="110" value="${vitals.temperature ?? ""}" ${isSigned ? "disabled" : ""} placeholder="98.6" />
          </label>
          <label class="admin-field">
            <span>Respiratory Rate (/min)</span>
            <input type="number" name="respiratoryRate" min="8" max="60" value="${vitals.respiratoryRate ?? ""}" ${isSigned ? "disabled" : ""} placeholder="16" />
          </label>
          <label class="admin-field">
            <span>Oxygen Saturation (SpO2 %)</span>
            <input type="number" name="oxygenSaturation" min="50" max="100" value="${vitals.oxygenSaturation ?? ""}" ${isSigned ? "disabled" : ""} placeholder="98" />
          </label>
          <label class="admin-field">
            <span>Weight (kg)</span>
            <input type="number" step="0.5" name="weight" min="1" max="300" value="${vitals.weight ?? ""}" ${isSigned ? "disabled" : ""} data-vitals-weight placeholder="70" />
          </label>
          <label class="admin-field">
            <span>Height (cm)</span>
            <input type="number" step="1" name="height" min="30" max="250" value="${vitals.height ?? ""}" ${isSigned ? "disabled" : ""} data-vitals-height placeholder="175" />
          </label>
        </div>

        <div style="margin-top:16px;padding:12px 16px;background:var(--secondary-surface,#F0F4F6);border-radius:6px;display:flex;align-items:center;justify-content:space-between;">
          <div style="font-size:13px;color:var(--text-secondary);">
            <strong>Calculated BMI:</strong> <span data-calculated-bmi style="font-weight:700;color:var(--text-primary);margin-left:4px;">—</span>
          </div>
          ${
            !isSigned
              ? `<button type="submit" class="admin-button primary" data-save-vitals-btn>Save Vital Signs</button>`
              : ""
          }
        </div>
      </form>
    </div>

    <!-- TAB 3: Diagnosis & Treatment Plan (EMR) -->
    <div id="tab-emr" class="consult-tab-content" style="display:none;">
      <form data-form-emr class="admin-form" style="display:flex;flex-direction:column;gap:16px;">
        <div style="background:#fff;border:1px solid var(--border);border-radius:8px;padding:16px;">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">
            <h4 style="margin:0;font-size:14px;color:var(--text-primary);">Clinical Diagnoses</h4>
            ${!isSigned ? `<button type="button" class="admin-button secondary" data-add-diagnosis-btn style="padding:4px 10px;font-size:12px;">+ Add Diagnosis</button>` : ""}
          </div>
          <div data-diagnosis-list style="display:flex;flex-direction:column;gap:8px;">
            ${diagnoses.length ? diagnoses.map((d, idx) => `
              <div class="diagnosis-row" style="display:flex;gap:8px;align-items:center;" data-diag-idx="${idx}">
                <input type="text" name="diag_name_${idx}" value="${esc(d.name)}" placeholder="Diagnosis name (e.g. Acute Bronchitis)" required ${isSigned ? "disabled" : ""} style="flex:2;" />
                <input type="text" name="diag_code_${idx}" value="${esc(d.code || "")}" placeholder="ICD/Code (e.g. J20.9)" ${isSigned ? "disabled" : ""} style="flex:1;" />
                ${!isSigned ? `<button type="button" class="admin-action-btn" data-remove-diag style="color:var(--error,#D14343);border:none;background:transparent;cursor:pointer;">✕</button>` : ""}
              </div>
            `).join("") : `
              <div class="diagnosis-row" style="display:flex;gap:8px;align-items:center;" data-diag-idx="0">
                <input type="text" name="diag_name_0" placeholder="Diagnosis name (e.g. Essential Hypertension)" required ${isSigned ? "disabled" : ""} style="flex:2;" />
                <input type="text" name="diag_code_0" placeholder="ICD/Code (e.g. I10)" ${isSigned ? "disabled" : ""} style="flex:1;" />
              </div>
            `}
          </div>
        </div>

        <div>
          <label class="admin-field">
            <span>Treatment Plan *</span>
            <textarea name="treatmentPlan" rows="3" required ${isSigned ? "disabled" : ""} placeholder="Therapeutic interventions, patient lifestyle recommendations, diet, fluids...">${esc(medicalRecord?.treatmentPlan || "")}</textarea>
          </label>
        </div>

        <div>
          <label class="admin-field">
            <span>Clinical Notes & Summary</span>
            <textarea name="clinicalNotes" rows="3" ${isSigned ? "disabled" : ""} placeholder="Assessment synthesis, patient response, differential considerations...">${esc(medicalRecord?.clinicalNotes || "")}</textarea>
          </label>
        </div>

        <div style="display:grid;grid-template-columns:1fr 1fr;gap:16px;">
          <div>
            <label class="admin-field">
              <span>Observations</span>
              <input type="text" name="observations" value="${esc(medicalRecord?.observations || "")}" ${isSigned ? "disabled" : ""} placeholder="Prognosis, behavioral observations" />
            </label>
          </div>
          <div>
            <label class="admin-field">
              <span>Follow-up Recommendation</span>
              <input type="text" name="followUp" value="${esc(medicalRecord?.followUp || "")}" ${isSigned ? "disabled" : ""} placeholder="e.g. Review in 10 days or if fever persists" />
            </label>
          </div>
        </div>

        ${
          !isSigned
            ? `<div style="display:flex;justify-content:flex-end;gap:10px;">
                <button type="submit" class="admin-button primary" data-save-emr-btn>Save Diagnosis & Plan</button>
              </div>`
            : medicalRecord?.status === "SIGNED"
            ? `<div style="padding:12px;background:#EAF5EF;border:1px solid #25835A;border-radius:6px;color:#25835A;font-size:13px;display:flex;align-items:center;gap:8px;">
                <span>✓ <strong>Medical record signed</strong> on ${medicalRecord.signedAt ? new Date(medicalRecord.signedAt).toLocaleString() : ""}.</span>
              </div>`
            : ""
        }
      </form>
    </div>

    <!-- TAB 4: Prescription Management -->
    <div id="tab-prescription" class="consult-tab-content" style="display:none;">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;">
        <div>
          <h4 style="margin:0;font-size:15px;color:var(--text-primary);">Prescription Order</h4>
          <p style="margin:2px 0 0;font-size:12px;color:var(--muted);">Add medications from hospital pharmacy inventory with precise dosage and frequency.</p>
        </div>
        <div style="display:flex;gap:8px;">
          ${prescription ? `<button type="button" class="admin-button secondary" data-print-rx-btn style="font-size:12px;">🖨 Print Prescription</button>` : ""}
          ${!isSigned && prescription && prescription.status === "DRAFT" ? `<button type="button" class="admin-button" style="background:#25835A;color:#fff;border-color:#25835A;font-size:12px;" data-sign-rx-btn>✓ Sign Prescription</button>` : ""}
        </div>
      </div>

      ${
        !isSigned
          ? `
          <!-- Medicine Add Toolbar -->
          <div style="background:var(--secondary-surface,#F0F4F6);border:1px solid var(--border);border-radius:6px;padding:14px;margin-bottom:16px;">
            <div style="font-size:13px;font-weight:600;margin-bottom:8px;color:var(--text-primary);">Add Medication</div>
            <div style="display:grid;grid-template-columns:2fr 1fr 1fr 1fr 1fr 80px;gap:8px;align-items:end;">
              <label class="admin-field" style="margin:0;">
                <span>Medicine (from Inventory)</span>
                <input type="text" list="meds-datalist" data-rx-med-name placeholder="Search medicine name..." />
                <datalist id="meds-datalist">
                  ${availableMeds.map((m) => `<option value="${esc(m.name)}" data-strength="${esc(m.strength || "")}">${esc(m.name)} ${esc(m.strength || "")} (${esc(m.dosageForm || "Tab")})</option>`).join("")}
                </datalist>
              </label>
              <label class="admin-field" style="margin:0;">
                <span>Dosage</span>
                <input type="text" data-rx-dosage placeholder="1 tab / 5 ml" />
              </label>
              <label class="admin-field" style="margin:0;">
                <span>Frequency</span>
                <select data-rx-freq>
                  <option value="Once daily (OD)">Once daily (OD)</option>
                  <option value="Twice daily (BID)">Twice daily (BID)</option>
                  <option value="Three times daily (TID)" selected>Three times daily (TID)</option>
                  <option value="Four times daily (QID)">Four times daily (QID)</option>
                  <option value="At bedtime (QHS)">At bedtime (QHS)</option>
                  <option value="As needed (PRN)">As needed (PRN)</option>
                </select>
              </label>
              <label class="admin-field" style="margin:0;">
                <span>Duration</span>
                <input type="text" data-rx-duration placeholder="5 days" value="5 days" />
              </label>
              <label class="admin-field" style="margin:0;">
                <span>Route</span>
                <select data-rx-route>
                  <option value="ORAL" selected>Oral</option>
                  <option value="IV">IV</option>
                  <option value="IM">IM</option>
                  <option value="TOPICAL">Topical</option>
                  <option value="INHALATION">Inhalation</option>
                </select>
              </label>
              <div>
                <button type="button" class="admin-button primary" data-add-rx-item-btn style="width:100%;padding:8px 0;text-align:center;">+ Add</button>
              </div>
            </div>
          </div>
        `
          : ""
      }

      <!-- Prescribed Items Table -->
      <div style="border:1px solid var(--border);border-radius:6px;overflow:hidden;margin-bottom:16px;">
        <table class="data-table" style="margin:0;">
          <thead>
            <tr>
              <th>Medicine Name</th>
              <th>Strength</th>
              <th>Dosage</th>
              <th>Frequency</th>
              <th>Duration</th>
              <th>Route</th>
              <th>Quantity</th>
              <th>Instructions</th>
              ${!isSigned ? `<th style="text-align:right;">Remove</th>` : ""}
            </tr>
          </thead>
          <tbody data-rx-items-body>
            ${
              rxItems.length
                ? rxItems
                    .map(
                      (item, i) => `
                <tr data-rx-row="${i}">
                  <td><strong>${esc(item.medicineName)}</strong></td>
                  <td>${esc(item.strength || "—")}</td>
                  <td>${esc(item.dosage)}</td>
                  <td>${esc(item.frequency)}</td>
                  <td>${esc(item.duration)}</td>
                  <td>${esc(item.route || "ORAL")}</td>
                  <td>${item.quantity || 1}</td>
                  <td>${esc(item.instructions || "After meals")}</td>
                  ${
                    !isSigned
                      ? `<td style="text-align:right;"><button type="button" class="admin-action-btn" data-delete-rx-item="${i}" style="color:var(--error,#D14343);border:none;background:transparent;cursor:pointer;">✕</button></td>`
                      : ""
                  }
                </tr>
              `
                    )
                    .join("")
                : `<tr><td colspan="9" style="text-align:center;padding:24px;color:var(--muted);">No medicines added to this prescription yet.</td></tr>`
            }
          </tbody>
        </table>
      </div>

      <label class="admin-field">
        <span>Prescription Notes & Advice</span>
        <textarea data-rx-notes rows="2" ${isSigned ? "disabled" : ""} placeholder="General lifestyle or dietary advice for patient...">${esc(prescription?.notes || "")}</textarea>
      </label>

      ${
        !isSigned
          ? `<div style="display:flex;justify-content:flex-end;gap:10px;margin-top:14px;">
              <button type="button" class="admin-button primary" data-save-rx-btn>Save Prescription</button>
            </div>`
          : ""
      }
    </div>

    <!-- TAB 5: Laboratory Orders -->
    <div id="tab-lab" class="consult-tab-content" style="display:none;">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;">
        <div>
          <h4 style="margin:0;font-size:15px;color:var(--text-primary);">Diagnostic Laboratory Orders</h4>
          <p style="margin:2px 0 0;font-size:12px;color:var(--muted);">Request laboratory investigations directly from this consultation encounter.</p>
        </div>
      </div>

      ${
        !isSigned && availableTests.length
          ? `
          <div style="background:var(--secondary-surface,#F0F4F6);border:1px solid var(--border);border-radius:6px;padding:16px;margin-bottom:18px;">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
              <strong style="font-size:13px;color:var(--text-primary);">Order New Laboratory Investigation</strong>
              <div style="display:flex;align-items:center;gap:8px;">
                <span style="font-size:12px;color:var(--muted);">Priority:</span>
                <select data-lab-priority style="padding:4px 8px;font-size:12px;border:1px solid var(--border);border-radius:4px;">
                  <option value="ROUTINE" selected>Routine</option>
                  <option value="URGENT">Urgent</option>
                  <option value="STAT">STAT / Emergency</option>
                </select>
                <button type="button" class="admin-button primary" data-create-lab-order-btn style="padding:5px 12px;font-size:12px;">+ Order Selected Tests</button>
              </div>
            </div>
            <div style="display:grid;grid-template-columns:repeat(auto-fill, minmax(220px, 1fr));gap:8px;max-height:160px;overflow-y:auto;background:#fff;border:1px solid var(--border);border-radius:6px;padding:10px;">
              ${availableTests.map((t) => `
                <label style="display:flex;align-items:center;gap:6px;font-size:12px;cursor:pointer;">
                  <input type="checkbox" name="lab_test_checkbox" value="${t._id}" />
                  <span><strong>${esc(t.name)}</strong> <small style="color:var(--muted);">${esc(t.code || "")}</small></span>
                </label>
              `).join("")}
            </div>
            <div style="margin-top:10px;">
              <input type="text" data-lab-notes placeholder="Clinical notes / instructions for laboratory staff (e.g. Fasting sample required, suspected thyroid dysfunction)..." style="width:100%;font-size:12px;padding:6px 10px;border:1px solid var(--border);border-radius:4px;box-sizing:border-box;" />
            </div>
          </div>
        `
          : !availableTests.length && !isSigned
          ? `<p style="color:var(--muted);font-size:13px;">No active laboratory tests configured in this hospital tenant.</p>`
          : ""
      }

      <div style="border:1px solid var(--border);border-radius:6px;overflow:hidden;">
        <table class="data-table" style="margin:0;">
          <thead>
            <tr>
              <th>Order Number</th>
              <th>Tests Ordered</th>
              <th>Priority</th>
              <th>Order Date</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody data-lab-orders-body>
            ${renderLabOrdersTableRows(existingLabOrders)}
          </tbody>
        </table>
      </div>
    </div>

    <!-- Finalise & Signature Footer -->
    <div style="margin-top:24px;padding-top:16px;border-top:1px solid var(--border);display:flex;justify-content:space-between;align-items:center;">
      <div>
        <button type="button" class="admin-button secondary" data-btn-back>Back to Dashboard</button>
      </div>
      <div style="display:flex;gap:10px;">
        ${
          !isSigned
            ? `
            <button type="button" class="admin-button secondary" data-save-draft-btn title="Save clinical encounter as draft">Save Draft</button>
            <button type="button" class="admin-button" style="background:#25835A;color:#fff;border-color:#25835A;" data-finalise-consult-btn title="Sign medical record and mark consultation as completed">✓ Sign & Finalise Consultation</button>
          `
            : `
            <span style="color:#25835A;font-weight:600;font-size:13px;display:flex;align-items:center;gap:6px;">
              ✓ Consultation Finalised
            </span>
          `
        }
      </div>
    </div>
  `;

  bindConsultationEvents(
    container,
    encounter,
    appointment,
    patient,
    medicalRecord,
    prescription,
    rxItems,
    isSigned,
    closeModal,
    onComplete
  );
};

const bindConsultationEvents = (
  container,
  encounter,
  appointment,
  patient,
  medicalRecord,
  prescription,
  initialRxItems,
  isSigned,
  closeModal,
  onComplete
) => {
  let activeRxItems = [...initialRxItems];
  let currentRecord = medicalRecord;
  let currentPrescription = prescription;

  // Tabs switching
  container.querySelectorAll("[data-consult-tabs] .tab-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const targetTab = btn.getAttribute("data-tab");
      container.querySelectorAll("[data-consult-tabs] .tab-btn").forEach((b) => {
        b.classList.remove("active");
        b.style.borderBottom = "none";
        b.style.color = "var(--muted)";
      });
      btn.classList.add("active");
      btn.style.borderBottom = "2px solid var(--primary)";
      btn.style.color = "var(--primary)";

      container.querySelectorAll(".consult-tab-content").forEach((tab) => {
        tab.style.display = tab.id === targetTab ? "block" : "none";
      });
    });
  });

  // BMI Auto-calculation
  const weightInput = container.querySelector("[data-vitals-weight]");
  const heightInput = container.querySelector("[data-vitals-height]");
  const bmiDisplay = container.querySelector("[data-calculated-bmi]");

  const updateBMI = () => {
    const w = parseFloat(weightInput?.value);
    const h = parseFloat(heightInput?.value);
    if (w > 0 && h > 0 && bmiDisplay) {
      const bmi = (w / ((h / 100) * (h / 100))).toFixed(1);
      let cat = "Normal";
      if (bmi < 18.5) cat = "Underweight";
      else if (bmi >= 25 && bmi < 30) cat = "Overweight";
      else if (bmi >= 30) cat = "Obese";
      bmiDisplay.textContent = `${bmi} kg/m² (${cat})`;
    } else if (bmiDisplay) {
      bmiDisplay.textContent = "—";
    }
  };
  weightInput?.addEventListener("input", updateBMI);
  heightInput?.addEventListener("input", updateBMI);
  updateBMI();

  // 1. Save History & Complaints
  container.querySelector("[data-form-clinical]")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const symptomsArr = (form.get("symptoms") || "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    const allergiesArr = (form.get("allergies") || "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

    try {
      await api.patch(`/encounters/${encounter._id}`, {
        chiefComplaint: form.get("chiefComplaint"),
        symptoms: symptomsArr,
        allergies: allergiesArr,
        medicalHistory: form.get("medicalHistory") || "",
        examinationNotes: form.get("examinationNotes") || "",
      });
      showToast("Clinical history saved successfully", "success");
    } catch (err) {
      showToast(err.message, "error");
    }
  });

  // 2. Save Vital Signs
  container.querySelector("[data-form-vitals]")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const vitalsData = {};
    if (form.get("bloodPressure")) vitalsData.bloodPressure = form.get("bloodPressure").trim();
    if (form.get("heartRate")) vitalsData.heartRate = Number(form.get("heartRate"));
    if (form.get("temperature")) vitalsData.temperature = Number(form.get("temperature"));
    if (form.get("respiratoryRate")) vitalsData.respiratoryRate = Number(form.get("respiratoryRate"));
    if (form.get("oxygenSaturation")) vitalsData.oxygenSaturation = Number(form.get("oxygenSaturation"));
    if (form.get("weight")) vitalsData.weight = Number(form.get("weight"));
    if (form.get("height")) vitalsData.height = Number(form.get("height"));

    try {
      await api.patch(`/encounters/${encounter._id}/vitals`, { vitals: vitalsData });
      showToast("Vital signs recorded", "success");
    } catch (err) {
      showToast(err.message, "error");
    }
  });

  // 3. EMR Diagnoses Dynamic Rows
  const diagListContainer = container.querySelector("[data-diagnosis-list]");
  container.querySelector("[data-add-diagnosis-btn]")?.addEventListener("click", () => {
    if (!diagListContainer) return;
    const count = diagListContainer.querySelectorAll(".diagnosis-row").length;
    const row = document.createElement("div");
    row.className = "diagnosis-row";
    row.style.cssText = "display:flex;gap:8px;align-items:center;margin-top:8px;";
    row.innerHTML = `
      <input type="text" name="diag_name_${count}" placeholder="Diagnosis name (e.g. Type 2 Diabetes)" required style="flex:2;" />
      <input type="text" name="diag_code_${count}" placeholder="ICD/Code (e.g. E11)" style="flex:1;" />
      <button type="button" class="admin-action-btn" data-remove-diag style="color:var(--error,#D14343);border:none;background:transparent;cursor:pointer;">✕</button>
    `;
    diagListContainer.appendChild(row);
    row.querySelector("[data-remove-diag]")?.addEventListener("click", () => row.remove());
  });

  diagListContainer?.querySelectorAll("[data-remove-diag]").forEach((b) => {
    b.addEventListener("click", () => b.closest(".diagnosis-row")?.remove());
  });

  // Save EMR Form
  container.querySelector("[data-form-emr]")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const diagnosesArr = [];
    diagListContainer?.querySelectorAll(".diagnosis-row").forEach((row) => {
      const nameInput = row.querySelector("input[name^='diag_name']");
      const codeInput = row.querySelector("input[name^='diag_code']");
      if (nameInput?.value.trim()) {
        diagnosesArr.push({ name: nameInput.value.trim(), code: (codeInput?.value || "").trim() });
      }
    });

    const payload = {
      diagnoses: diagnosesArr,
      treatmentPlan: form.get("treatmentPlan") || "",
      clinicalNotes: form.get("clinicalNotes") || "",
      observations: form.get("observations") || "",
      followUp: form.get("followUp") || "",
    };

    try {
      if (currentRecord) {
        const res = await api.patch(`/medical-records/${currentRecord._id}`, payload);
        currentRecord = res.record;
      } else {
        const res = await api.post(`/medical-records`, { ...payload, encounterId: encounter._id });
        currentRecord = res.record;
      }
      showToast("Diagnosis and treatment plan saved", "success");
    } catch (err) {
      showToast(err.message, "error");
    }
  });

  // 4. Prescription Builder Actions
  const medNameInput = container.querySelector("[data-rx-med-name]");
  const dosageInput = container.querySelector("[data-rx-dosage]");
  const freqSelect = container.querySelector("[data-rx-freq]");
  const durInput = container.querySelector("[data-rx-duration]");
  const routeSelect = container.querySelector("[data-rx-route]");
  const rxTableBody = container.querySelector("[data-rx-items-body]");

  const renderRxTableRows = () => {
    if (!rxTableBody) return;
    if (!activeRxItems.length) {
      rxTableBody.innerHTML = `<tr><td colspan="9" style="text-align:center;padding:24px;color:var(--muted);">No medicines added to this prescription yet.</td></tr>`;
      return;
    }
    rxTableBody.innerHTML = activeRxItems
      .map(
        (item, i) => `
        <tr data-rx-row="${i}">
          <td><strong>${esc(item.medicineName)}</strong></td>
          <td>${esc(item.strength || "—")}</td>
          <td>${esc(item.dosage)}</td>
          <td>${esc(item.frequency)}</td>
          <td>${esc(item.duration)}</td>
          <td>${esc(item.route || "ORAL")}</td>
          <td>${item.quantity || 1}</td>
          <td>${esc(item.instructions || "After meals")}</td>
          ${
            !isSigned
              ? `<td style="text-align:right;"><button type="button" class="admin-action-btn" data-delete-rx-item="${i}" style="color:var(--error,#D14343);border:none;background:transparent;cursor:pointer;">✕</button></td>`
              : ""
          }
        </tr>
      `
      )
      .join("");

    rxTableBody.querySelectorAll("[data-delete-rx-item]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const idx = parseInt(btn.getAttribute("data-delete-rx-item"), 10);
        activeRxItems.splice(idx, 1);
        renderRxTableRows();
      });
    });
  };

  container.querySelector("[data-add-rx-item-btn]")?.addEventListener("click", () => {
    const name = medNameInput?.value.trim();
    const dosage = dosageInput?.value.trim();
    if (!name || !dosage) {
      showToast("Medicine name and dosage are required", "warning");
      return;
    }
    activeRxItems.push({
      medicineName: name,
      strength: "",
      dosage: dosage,
      frequency: freqSelect?.value || "TID",
      duration: durInput?.value || "5 days",
      route: routeSelect?.value || "ORAL",
      quantity: 10,
      instructions: "Take as directed",
    });
    if (medNameInput) medNameInput.value = "";
    if (dosageInput) dosageInput.value = "";
    renderRxTableRows();
  });

  // Save Prescription
  container.querySelector("[data-save-rx-btn]")?.addEventListener("click", async () => {
    if (!activeRxItems.length) {
      showToast("Add at least one medicine to save the prescription", "warning");
      return;
    }
    const notes = container.querySelector("[data-rx-notes]")?.value || "";

    try {
      if (currentPrescription) {
        const res = await api.patch(`/prescriptions/${currentPrescription._id}`, {
          items: activeRxItems,
          notes,
        });
        currentPrescription = res.prescription;
      } else {
        const res = await api.post(`/prescriptions`, {
          encounterId: encounter._id,
          items: activeRxItems,
          notes,
        });
        currentPrescription = res.prescription;
      }
      showToast("Prescription saved", "success");
    } catch (err) {
      showToast(err.message, "error");
    }
  });

  // Sign Prescription
  container.querySelector("[data-sign-rx-btn]")?.addEventListener("click", async () => {
    if (!currentPrescription) {
      showToast("Save prescription first before signing", "warning");
      return;
    }
    try {
      const res = await api.patch(`/prescriptions/${currentPrescription._id}/sign`, {});
      currentPrescription = res.prescription;
      showToast("Prescription signed successfully", "success");
    } catch (err) {
      showToast(err.message, "error");
    }
  });

  // Print Prescription
  container.querySelector("[data-print-rx-btn]")?.addEventListener("click", () => {
    if (currentPrescription) {
      openPrescriptionPrintModal(currentPrescription, patient);
    }
  });

  // 5. Create Lab Order
  const createLabBtn = container.querySelector("[data-create-lab-order-btn]");
  const labOrdersBody = container.querySelector("[data-lab-orders-body]");
  const labNotesInput = container.querySelector("[data-lab-notes]");
  const labTabBtn = container.querySelector('[data-tab="tab-lab"]');

  createLabBtn?.addEventListener("click", async () => {
    const checkedBoxes = container.querySelectorAll("input[name='lab_test_checkbox']:checked");
    const testIds = Array.from(checkedBoxes).map((cb) => cb.value);
    if (!testIds.length) {
      showToast("Select at least one test to place a lab order", "warning");
      return;
    }
    const priority = container.querySelector("[data-lab-priority]")?.value || "ROUTINE";
    const clinicalNotes = labNotesInput?.value?.trim() || "";

    createLabBtn.disabled = true;
    const originalText = createLabBtn.textContent;
    createLabBtn.textContent = "Ordering…";

    try {
      const orderRes = await api.post(`/laboratory/orders`, {
        encounterId: encounter._id,
        testIds,
        priority,
        clinicalNotes,
      });
      showToast("Laboratory order created", "success");
      // Uncheck checkboxes & clear notes
      checkedBoxes.forEach((cb) => {
        cb.checked = false;
      });
      if (labNotesInput) {
        labNotesInput.value = "";
      }

      // Dynamically update the lab orders table & badge
      try {
        const updatedOrdersRes = await api.get(`/laboratory/orders?encounterId=${encounter._id}`);
        const orders = (updatedOrdersRes.orders || []).filter(
          (o) => String(o.encounterId?._id || o.encounterId) === String(encounter._id)
        );
        if (labOrdersBody) {
          labOrdersBody.innerHTML = renderLabOrdersTableRows(orders.length ? orders : [orderRes.order]);
        }
        if (labTabBtn) {
          labTabBtn.textContent = `5. Lab Orders (${orders.length || 1})`;
        }
      } catch {
        if (orderRes.order && labOrdersBody) {
          labOrdersBody.innerHTML = renderLabOrdersTableRows([orderRes.order]);
        }
      }
    } catch (err) {
      showToast(err.message, "error");
    } finally {
      createLabBtn.disabled = false;
      createLabBtn.textContent = originalText;
    }
  });

  // Final Consultation Actions:
  // Save Draft
  container.querySelector("[data-save-draft-btn]")?.addEventListener("click", async () => {
    try {
      await api.patch(`/encounters/${encounter._id}`, { status: "IN_PROGRESS" });
      showToast("Encounter saved as draft", "info");
      closeModal();
      onComplete();
    } catch (err) {
      showToast(err.message, "error");
    }
  });

  // Sign & Finalise Consultation
  container.querySelector("[data-finalise-consult-btn]")?.addEventListener("click", async () => {
    if (!confirm("Are you sure you want to sign and finalise this consultation? Signed records cannot be overwritten and require formal clinical amendments.")) {
      return;
    }

    try {
      // 1. Ensure medical record exists & is signed
      if (currentRecord) {
        if (currentRecord.status !== "SIGNED") {
          await api.patch(`/medical-records/${currentRecord._id}/sign`, {});
        }
      } else {
        // Create baseline medical record if not created
        const newRec = await api.post(`/medical-records`, {
          encounterId: encounter._id,
          diagnoses: [{ name: "General Consultation Review", code: "Z00.0" }],
          treatmentPlan: "Consultation completed as documented.",
          clinicalNotes: "Record signed by attending physician.",
        });
        await api.patch(`/medical-records/${newRec.record._id}/sign`, {});
      }

      // 1b. Ensure prescription is saved & signed if medications were added
      if (activeRxItems.length > 0) {
        const notes = container.querySelector("[data-rx-notes]")?.value || "";
        if (!currentPrescription) {
          const res = await api.post(`/prescriptions`, {
            encounterId: encounter._id,
            items: activeRxItems,
            notes,
          });
          currentPrescription = res.prescription;
        } else if (currentPrescription.status === "DRAFT") {
          const res = await api.patch(`/prescriptions/${currentPrescription._id}`, {
            items: activeRxItems,
            notes,
          });
          currentPrescription = res.prescription;
        }
        if (currentPrescription && currentPrescription.status === "DRAFT") {
          const res = await api.patch(`/prescriptions/${currentPrescription._id}/sign`, {});
          currentPrescription = res.prescription;
        }
      } else if (currentPrescription && currentPrescription.status === "DRAFT") {
        const res = await api.patch(`/prescriptions/${currentPrescription._id}/sign`, {});
        currentPrescription = res.prescription;
      }

      // 2. Mark encounter completed
      await api.patch(`/encounters/${encounter._id}`, { status: "COMPLETED" });

      // 3. Mark appointment completed
      const apptId = appointment._id || encounter.appointmentId?._id || encounter.appointmentId;
      if (apptId) {
        await api.patch(`/appointments/${apptId}/status`, { status: "COMPLETED" }).catch(() => {});
      }

      showToast("Consultation signed and finalised successfully", "success");
      closeModal();
      onComplete();
    } catch (err) {
      showToast(err.message, "error");
    }
  });

  // Back button
  container.querySelector("[data-btn-back]")?.addEventListener("click", closeModal);
};
