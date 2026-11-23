/**
 * Patient Portal — Prescriptions
 *
 * Shows signed/active prescriptions for the authenticated patient.
 */

const esc = (value = "") =>
  String(value ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

const fmt = (dateStr) => {
  if (!dateStr) return "—";
  try { return new Date(dateStr).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }); }
  catch { return String(dateStr); }
};

const statusBadge = (status) =>
  `<span class="badge badge-${String(status || "").toLowerCase()}">${esc(status || "—")}</span>`;

export const renderPatientPrescriptions = (prescriptions) => {
  if (!prescriptions.length) {
    return `
      <section class="page-heading"><div><h2>Prescriptions</h2><p>Your active prescriptions.</p></div></section>
      <section class="admin-state state-empty">
        <h2>No prescriptions</h2>
        <p>Signed prescriptions will appear here after a consultation.</p>
      </section>`;
  }

  const cards = prescriptions
    .map((p) => {
      const doctorName = p.doctorId?.userId?.name || "—";
      const specialty = p.doctorId?.specialisation || "—";
      const items = Array.isArray(p.items) && p.items.length
        ? `<ul style="margin:0.5rem 0 0;padding-left:1.25rem">${p.items.map((item) =>
            `<li>
              <strong>${esc(item.name || item.medicineName || "Medicine")}</strong>
              ${item.strength ? `· ${esc(item.strength)}` : ""}
              ${item.dosageForm ? `· ${esc(item.dosageForm)}` : ""}
              ${item.frequency ? `<br><small>Frequency: ${esc(item.frequency)}</small>` : ""}
              ${item.duration ? `<small>· Duration: ${esc(item.duration)}</small>` : ""}
              ${item.instructions ? `<br><small>Instructions: ${esc(item.instructions)}</small>` : ""}
            </li>`).join("")}</ul>`
        : "<p><small>No items listed.</small></p>";

      return `
        <article class="admin-card" style="margin-bottom:1rem;padding:1.25rem;border:1px solid var(--border);border-radius:8px">
          <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:1rem;flex-wrap:wrap">
            <div>
              <strong>Rx ${esc(p.prescriptionNumber || "")}</strong>
              <small style="display:block;color:var(--text-secondary);margin-top:0.25rem">
                Dr. ${esc(doctorName)} · ${esc(specialty)} · ${fmt(p.signedAt || p.createdAt)}
              </small>
            </div>
            ${statusBadge(p.status)}
          </div>
          ${items}
          ${p.notes ? `<p style="margin:0.75rem 0 0"><strong>Notes:</strong> ${esc(p.notes)}</p>` : ""}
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
