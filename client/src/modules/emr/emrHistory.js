import { api } from "../../core/api/apiClient.js";
import { showToast } from "../../components/common/Toast.js";
import { statusBadge } from "../../components/common/Table.js";

const esc = (val = "") =>
  String(val ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

export const openEmrHistoryModal = async (container, patientId) => {
  container.innerHTML = `
    <div class="modal-backdrop" data-emr-backdrop>
      <div class="modal-card" style="max-width:860px;width:95vw;max-height:90vh;display:flex;flex-direction:column;padding:0;overflow:hidden;">
        <div style="padding:16px 20px;border-bottom:1px solid var(--border);display:flex;justify-content:space-between;align-items:center;background:var(--secondary-surface,#F0F4F6);">
          <div>
            <span style="font-size:11px;font-weight:700;letter-spacing:0.05em;color:var(--primary);text-transform:uppercase;">Electronic Medical Record (EMR)</span>
            <h3 style="margin:2px 0 0;font-size:18px;">Patient Medical History</h3>
          </div>
          <button type="button" class="admin-button secondary" data-emr-close style="padding:4px 10px;font-size:13px;">✕ Close</button>
        </div>

        <div style="padding:20px;overflow-y:auto;flex:1;" data-emr-body>
          <div style="display:flex;justify-content:center;padding:40px 0;">
            <div class="spinner"></div>
          </div>
        </div>
      </div>
    </div>
  `;

  const backdrop = container.querySelector("[data-emr-backdrop]");
  const closeBtn = container.querySelector("[data-emr-close]");
  const bodyEl = container.querySelector("[data-emr-body]");

  const closeModal = () => {
    container.innerHTML = "";
  };

  closeBtn?.addEventListener("click", closeModal);
  backdrop?.addEventListener("click", (e) => {
    if (e.target === backdrop) closeModal();
  });

  try {
    const [patientRes, recordsRes, encountersRes, rxRes] = await Promise.all([
      api.get(`/patients/${patientId}`).catch(() => ({ patient: {} })),
      api.get(`/medical-records?patientId=${patientId}`).catch(() => ({ records: [] })),
      api.get(`/encounters?patientId=${patientId}`).catch(() => ({ encounters: [] })),
      api.get(`/prescriptions?patientId=${patientId}`).catch(() => ({ prescriptions: [] })),
    ]);

    const patient = patientRes.patient || {};
    const records = recordsRes.records || [];
    const encounters = encountersRes.encounters || [];
    const prescriptions = rxRes.prescriptions || [];

    renderEmrContent(container, bodyEl, patient, records, encounters, prescriptions, patientId);
  } catch (err) {
    bodyEl.innerHTML = `
      <section class="admin-state state-error">
        <h2>Unable to load medical records</h2>
        <p>${esc(err.message)}</p>
      </section>
    `;
  }
};

const renderEmrContent = (container, bodyEl, patient, records, encounters, prescriptions, patientId) => {
  const pName = `${patient.firstName || ""} ${patient.lastName || ""}`.trim() || "Patient";
  const age = patient.dateOfBirth
    ? `${new Date().getFullYear() - new Date(patient.dateOfBirth).getFullYear()} yrs`
    : "—";

  bodyEl.innerHTML = `
    <!-- Patient Identity Card -->
    <div style="background:#fff;border:1px solid var(--border);border-radius:8px;padding:16px;margin-bottom:20px;display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:12px;">
      <div>
        <h4 style="margin:0;font-size:17px;color:var(--text-primary);">${esc(pName)}</h4>
        <div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:6px;font-size:12px;color:var(--text-secondary);">
          <span>MRN: <strong>${esc(patient.mrn || "—")}</strong></span>
          <span>•</span>
          <span>Gender: ${esc(patient.gender || "—")}</span>
          <span>•</span>
          <span>Age: ${age}</span>
          ${patient.bloodGroup ? `<span>•</span><span style="color:#D14343;font-weight:600;">Blood: ${esc(patient.bloodGroup)}</span>` : ""}
          <span>•</span>
          <span>Phone: ${esc(patient.phone || "—")}</span>
        </div>
      </div>
      <div>
        <span style="font-size:12px;background:var(--secondary-surface,#F0F4F6);border:1px solid var(--border);padding:4px 8px;border-radius:4px;">
          ${encounters.length} Total Visits • ${prescriptions.length} Prescriptions
        </span>
      </div>
    </div>

    <!-- Clinical Timeline of Encounters and Medical Records -->
    <div style="display:flex;flex-direction:column;gap:16px;">
      <h4 style="margin:0;font-size:15px;color:var(--text-primary);">Encounters & Clinical Records</h4>

      ${
        !encounters.length
          ? `<section class="admin-state"><p>No previous clinical encounters recorded for this patient.</p></section>`
          : encounters
              .map((enc) => {
                const rec = records.find(
                  (r) => String(r.encounterId?._id || r.encounterId) === String(enc._id)
                );
                const rx = prescriptions.find(
                  (p) => String(p.encounterId?._id || p.encounterId) === String(enc._id)
                );
                const doc = enc.doctorId || {};
                const docName = doc.userId?.name || "Attending Doctor";
                const vitals = enc.vitals || {};
                const diagnoses = rec?.diagnoses || [];
                const amendments = rec?.amendments || [];

                return `
                  <article style="background:#fff;border:1px solid var(--border);border-radius:8px;padding:18px;position:relative;" data-record-card="${rec?._id || ""}">
                    <div style="display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:12px;border-bottom:1px solid var(--border);padding-bottom:10px;">
                      <div>
                        <div style="display:flex;align-items:center;gap:8px;">
                          <strong style="font-size:15px;color:var(--text-primary);">${enc.occurredAt ? new Date(enc.occurredAt).toLocaleDateString([], { month: "short", day: "numeric", year: "numeric" }) : "Visit"}</strong>
                          <code>${esc(enc.encounterNumber || "—")}</code>
                          ${statusBadge(rec?.status || enc.status)}
                        </div>
                        <small style="color:var(--muted);margin-top:2px;display:block;">Physician: Dr. ${esc(docName)} (${esc(doc.specialisation || "General")})</small>
                      </div>

                      <div style="display:flex;gap:6px;">
                        ${
                          rec?.status === "SIGNED"
                            ? `<button type="button" class="admin-action-btn" data-amend-btn="${rec._id}" style="color:var(--primary);border-color:var(--primary);" title="Create structured clinical amendment">Amend Record</button>`
                            : ""
                        }
                      </div>
                    </div>

                    <!-- Complaints & Vitals -->
                    <div style="display:grid;grid-template-columns:1fr 1fr;gap:14px;margin-bottom:12px;">
                      <div>
                        <span style="font-size:11px;font-weight:600;color:var(--muted);text-transform:uppercase;">Chief Complaint</span>
                        <p style="margin:2px 0 0;font-size:13px;color:var(--text-primary);">${esc(enc.chiefComplaint || "General consultation")}</p>
                        ${enc.symptoms?.length ? `<small style="color:var(--text-secondary);display:block;margin-top:2px;">Symptoms: ${enc.symptoms.map(esc).join(", ")}</small>` : ""}
                        ${enc.allergies?.length ? `<small style="color:#D14343;display:block;margin-top:2px;font-weight:600;">Allergies: ${enc.allergies.map(esc).join(", ")}</small>` : ""}
                      </div>

                      <div>
                        <span style="font-size:11px;font-weight:600;color:var(--muted);text-transform:uppercase;">Vital Signs</span>
                        <div style="font-size:12px;color:var(--text-secondary);margin-top:2px;display:flex;flex-wrap:wrap;gap:8px;">
                          ${vitals.bloodPressure ? `<span>BP: <strong>${esc(vitals.bloodPressure)}</strong></span>` : ""}
                          ${vitals.heartRate ? `<span>Pulse: <strong>${vitals.heartRate} bpm</strong></span>` : ""}
                          ${vitals.temperature ? `<span>Temp: <strong>${vitals.temperature}°F</strong></span>` : ""}
                          ${vitals.oxygenSaturation ? `<span>SpO2: <strong>${vitals.oxygenSaturation}%</strong></span>` : ""}
                          ${vitals.weight ? `<span>Wt: <strong>${vitals.weight} kg</strong></span>` : ""}
                        </div>
                      </div>
                    </div>

                    <!-- Diagnoses & Treatment Plan -->
                    ${
                      rec
                        ? `
                        <div style="background:var(--secondary-surface,#F0F4F6);border-radius:6px;padding:12px;margin-bottom:10px;">
                          <div style="margin-bottom:6px;">
                            <span style="font-size:11px;font-weight:600;color:var(--muted);text-transform:uppercase;">Diagnoses:</span>
                            <span style="font-size:13px;font-weight:600;color:var(--text-primary);margin-left:6px;">
                              ${diagnoses.map((d) => `${esc(d.name)}${d.code ? ` (${esc(d.code)})` : ""}`).join(", ") || "Clinical evaluation completed"}
                            </span>
                          </div>

                          <div style="margin-bottom:6px;">
                            <span style="font-size:11px;font-weight:600;color:var(--muted);text-transform:uppercase;">Treatment Plan:</span>
                            <p style="margin:2px 0 0;font-size:13px;color:var(--text-secondary);">${esc(rec.treatmentPlan || "Documented in clinical chart")}</p>
                          </div>

                          ${
                            rec.clinicalNotes
                              ? `<div>
                                  <span style="font-size:11px;font-weight:600;color:var(--muted);text-transform:uppercase;">Clinical Notes:</span>
                                  <p style="margin:2px 0 0;font-size:13px;color:var(--text-secondary);">${esc(rec.clinicalNotes)}</p>
                                </div>`
                              : ""
                          }

                          ${
                            rec.followUp
                              ? `<div style="margin-top:4px;font-size:12px;color:var(--primary);font-weight:500;">
                                  Follow-up: ${esc(rec.followUp)}
                                </div>`
                              : ""
                          }
                        </div>
                      `
                        : ""
                    }

                    <!-- Associated Prescription if any -->
                    ${
                      rx && rx.items?.length
                        ? `
                        <div style="border-top:1px dashed var(--border);padding-top:8px;margin-top:8px;font-size:12px;">
                          <span style="font-weight:600;color:var(--text-primary);">Prescribed Medications (${rx.items.length}):</span>
                          <span style="color:var(--text-secondary);margin-left:6px;">
                            ${rx.items.map((i) => `<strong>${esc(i.medicineName)}</strong> (${esc(i.dosage)} - ${esc(i.frequency)})`).join("; ")}
                          </span>
                        </div>
                      `
                        : ""
                    }

                    <!-- Clinical Amendments Audit History -->
                    ${
                      amendments.length
                        ? `
                        <div style="margin-top:10px;border-top:1px solid var(--border);padding-top:8px;">
                          <span style="font-size:11px;font-weight:700;color:#D97706;text-transform:uppercase;">Clinical Amendments (${amendments.length}):</span>
                          <div style="display:flex;flex-direction:column;gap:6px;margin-top:4px;">
                            ${amendments
                              .map(
                                (am) => `
                              <div style="font-size:12px;background:#FFF5E6;border-left:3px solid #D97706;padding:6px 10px;border-radius:0 4px 4px 0;">
                                <div style="display:flex;justify-content:space-between;color:var(--muted);font-size:11px;">
                                  <span>Author: ${esc(am.authorId?.name || "Physician")}</span>
                                  <span>${am.amendedAt ? new Date(am.amendedAt).toLocaleString() : ""}</span>
                                </div>
                                <div style="margin-top:2px;"><strong>Reason:</strong> ${esc(am.reason)}</div>
                              </div>
                            `
                              )
                              .join("")}
                          </div>
                        </div>
                      `
                        : ""
                    }
                  </article>
                `;
              })
              .join("")
      }
    </div>
  `;

  // Bind Amendment actions
  bodyEl.querySelectorAll("[data-amend-btn]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const recId = btn.getAttribute("data-amend-btn");
      const record = records.find((r) => r._id === recId);
      if (!record) return;

      openAmendmentDialog(container, record, () => {
        openEmrHistoryModal(container, patientId);
      });
    });
  });
};

const openAmendmentDialog = (container, record, onAmended = () => {}) => {
  const dialogEl = document.createElement("div");
  dialogEl.className = "modal-backdrop";
  dialogEl.style.zIndex = "1000";
  dialogEl.innerHTML = `
    <div class="modal-card" style="max-width:560px;width:95vw;">
      <h3 style="margin:0 0 8px;font-size:17px;">Amend Signed Medical Record</h3>
      <p style="color:var(--text-secondary);font-size:13px;margin:0 0 16px;">
        Signed medical records cannot be overwritten. An amendment records your rationale, author identity, and timestamp alongside the prior version.
      </p>

      <form data-amend-form class="admin-form" style="display:flex;flex-direction:column;gap:12px;">
        <label class="admin-field">
          <span>Clinical Reason for Amendment *</span>
          <input type="text" name="reason" required placeholder="e.g. Revised diagnosis following lab results" />
        </label>

        <label class="admin-field">
          <span>Updated Treatment Plan</span>
          <textarea name="treatmentPlan" rows="3">${esc(record.treatmentPlan || "")}</textarea>
        </label>

        <label class="admin-field">
          <span>Updated Clinical Notes</span>
          <textarea name="clinicalNotes" rows="3">${esc(record.clinicalNotes || "")}</textarea>
        </label>

        <label class="admin-field">
          <span>Updated Follow-up</span>
          <input type="text" name="followUp" value="${esc(record.followUp || "")}" />
        </label>

        <div style="display:flex;justify-content:flex-end;gap:10px;margin-top:12px;">
          <button type="button" class="admin-button secondary" data-cancel-amend>Cancel</button>
          <button type="submit" class="admin-button primary" data-submit-amend>Submit Formal Amendment</button>
        </div>
      </form>
    </div>
  `;

  document.body.appendChild(dialogEl);

  dialogEl.querySelector("[data-cancel-amend]")?.addEventListener("click", () => {
    dialogEl.remove();
  });

  dialogEl.querySelector("[data-amend-form]")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const reason = form.get("reason")?.trim();
    if (!reason) {
      showToast("Amendment reason is required", "warning");
      return;
    }

    const updates = {
      treatmentPlan: form.get("treatmentPlan") || "",
      clinicalNotes: form.get("clinicalNotes") || "",
      followUp: form.get("followUp") || "",
    };

    try {
      await api.post(`/medical-records/${record._id}/amendments`, {
        reason,
        updates,
      });
      showToast("Clinical amendment recorded successfully", "success");
      dialogEl.remove();
      onAmended();
    } catch (err) {
      showToast(err.message, "error");
    }
  });
};
