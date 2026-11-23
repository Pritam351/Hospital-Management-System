/**
 * Patient Portal — Medical Records
 *
 * Shows only SIGNED medical records belonging to the authenticated patient.
 * The backend enforces this restriction; the frontend renders accordingly.
 */

const esc = (value = "") =>
  String(value ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

const fmt = (dateStr) => {
  if (!dateStr) return "—";
  try { return new Date(dateStr).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }); }
  catch { return String(dateStr); }
};

const diagnosesList = (diagnoses = []) =>
  Array.isArray(diagnoses) && diagnoses.length
    ? diagnoses.map((d) => esc(d.name || d)).join(", ")
    : "—";

export const renderPatientRecords = (records) => {
  if (!records.length) {
    return `
      <section class="page-heading"><div><h2>Medical Records</h2><p>Your signed clinical records.</p></div></section>
      <section class="admin-state state-empty">
        <h2>No signed records</h2>
        <p>Your signed medical records will appear here after a consultation.</p>
      </section>`;
  }

  const cards = records
    .map((r) => {
      const doctorName = r.doctorId?.userId?.name || "—";
      const specialty = r.doctorId?.specialisation || "—";
      const encounterDate = fmt(r.encounterId?.occurredAt || r.createdAt);
      return `
        <article class="admin-card" style="margin-bottom:1rem;padding:1.25rem;border:1px solid var(--border);border-radius:8px">
          <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:1rem;flex-wrap:wrap">
            <div>
              <strong>Consultation — ${esc(encounterDate)}</strong>
              <small style="display:block;color:var(--text-secondary);margin-top:0.25rem">
                Dr. ${esc(doctorName)} · ${esc(specialty)}
              </small>
            </div>
            <span class="badge badge-signed">Signed</span>
          </div>
          ${r.diagnoses?.length
            ? `<p style="margin:0.75rem 0 0.25rem"><strong>Diagnoses:</strong> ${diagnosesList(r.diagnoses)}</p>`
            : ""}
          ${r.clinicalNotes
            ? `<p style="margin:0.5rem 0"><strong>Clinical notes:</strong> ${esc(r.clinicalNotes)}</p>`
            : ""}
          ${r.treatmentPlan
            ? `<p style="margin:0.5rem 0"><strong>Treatment plan:</strong> ${esc(r.treatmentPlan)}</p>`
            : ""}
          ${r.followUp
            ? `<p style="margin:0.5rem 0"><strong>Follow-up:</strong> ${esc(r.followUp)}</p>`
            : ""}
        </article>`;
    })
    .join("");

  return `
    <section class="page-heading">
      <div>
        <h2>Medical Records</h2>
        <p>Your signed clinical records from consultations.</p>
      </div>
    </section>
    <section>${cards}</section>`;
};
