/**
 * Patient Portal — Prescriptions
 *
 * Shows signed/active prescriptions for the authenticated patient.
 * Fully details medication name, strength, dosage, frequency, duration, route,
 * instructions, doctor and consultation date.
 */
import { statusBadge } from "../../components/common/Table.js";

const esc = (value = "") =>
  String(value ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

const fmt = (dateStr) => {
  if (!dateStr) return "—";
  try {
    return new Date(dateStr).toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  } catch {
    return String(dateStr);
  }
};

export const renderPatientPrescriptions = (prescriptions) => {
  if (!Array.isArray(prescriptions) || !prescriptions.length) {
    return `
      <section class="page-heading">
        <div>
          <h2>Prescriptions</h2>
          <p>Your active and historical prescriptions.</p>
        </div>
      </section>
      <section class="admin-state state-empty">
        <h2>No prescriptions</h2>
        <p>Signed prescriptions will appear here after a consultation is finalised.</p>
      </section>`;
  }

  const cards = prescriptions
    .map((p) => {
      const doctorName = p.doctorId?.userId?.name || "Attending Physician";
      const specialty = p.doctorId?.specialisation || "General";
      const consultationDate = fmt(p.signedAt || p.createdAt);

      const items = Array.isArray(p.items) && p.items.length
        ? `
          <div style="margin-top:14px;border:1px solid var(--border);border-radius:6px;overflow-x:auto;">
            <table class="data-table" style="margin:0;width:100%;font-size:13px;">
              <thead>
                <tr>
                  <th>Medicine Name</th>
                  <th>Strength</th>
                  <th>Dosage</th>
                  <th>Frequency</th>
                  <th>Duration</th>
                  <th>Route</th>
                  <th>Instructions</th>
                </tr>
              </thead>
              <tbody>
                ${p.items
                  .map(
                    (item) => `
                  <tr>
                    <td><strong>${esc(item.medicineName || item.name || "Medicine")}</strong></td>
                    <td>${esc(item.strength || "—")}</td>
                    <td>${esc(item.dosage || "—")}</td>
                    <td>${esc(item.frequency || "—")}</td>
                    <td>${esc(item.duration || "—")}</td>
                    <td><span style="font-size:11px;padding:2px 6px;background:var(--surface-2);border-radius:4px;font-weight:600;">${esc(item.route || "ORAL")}</span></td>
                    <td>${esc(item.instructions || "Take as directed")}</td>
                  </tr>`
                  )
                  .join("")}
              </tbody>
            </table>
          </div>`
        : `<p style="color:var(--muted);font-size:13px;margin:8px 0 0;">No medication items recorded.</p>`;

      return `
        <article class="data-panel" style="margin-bottom:1.25rem;border:1px solid var(--border);border-radius:8px;padding:1.25rem;">
          <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:1rem;flex-wrap:wrap;border-bottom:1px solid var(--border);padding-bottom:10px;">
            <div>
              <div style="display:flex;align-items:center;gap:10px;">
                <strong style="font-size:15px;color:var(--primary);font-family:monospace;">Rx ${esc(p.prescriptionNumber || "")}</strong>
                ${statusBadge(p.status)}
              </div>
              <div style="color:var(--muted);font-size:13px;margin-top:4px;">
                <span><strong>Prescribing Doctor:</strong> Dr. ${esc(doctorName)} (${esc(specialty)})</span>
                <span style="margin-left:14px;"><strong>Consultation Date:</strong> ${consultationDate}</span>
              </div>
            </div>
          </div>
          ${items}
          ${
            p.notes
              ? `<div style="margin-top:12px;padding:8px 12px;background:var(--surface-2);border-radius:6px;font-size:13px;">
                  <strong style="color:var(--text);">Prescription Notes:</strong>
                  <span style="color:var(--muted);margin-left:4px;">${esc(p.notes)}</span>
                </div>`
              : ""
          }
        </article>`;
    })
    .join("");

  return `
    <section class="page-heading">
      <div>
        <h2>Prescriptions</h2>
        <p>Your active and historical prescriptions.</p>
      </div>
    </section>
    <section>${cards}</section>`;
};
