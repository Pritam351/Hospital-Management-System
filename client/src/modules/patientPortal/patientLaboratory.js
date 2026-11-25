/**
 * Patient Portal — Laboratory Reports
 *
 * Shows RELEASED laboratory reports for the authenticated patient.
 * Results are only visible after they have been verified and released by
 * authorised lab staff. Draft or verified-but-unreleased results are not shown.
 *
 * All patient data is derived from server-side identity — never from client IDs.
 */
import { statusBadge } from "../../components/common/Table.js";

const esc = (value = "") =>
  String(value ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

const fmt = (dateStr) => {
  if (!dateStr) return "—";
  try {
    return new Date(dateStr).toLocaleDateString("en-IN", {
      day: "2-digit", month: "short", year: "numeric",
    });
  } catch { return String(dateStr); }
};

const PRIORITY_COLOR = {
  STAT: "#D14343",
  URGENT: "#D97706",
  ROUTINE: "var(--text-secondary)",
};

/**
 * Render a list of released lab orders with their embedded results.
 * Each order is rendered as an expandable report card.
 *
 * @param {Array} orders - Released lab orders (status === "RELEASED")
 * @param {Map} resultsMap - Map<orderId, results[]> of RELEASED results per order
 */
export const renderPatientLabReports = (orders = [], resultsMap = new Map()) => {
  if (!Array.isArray(orders) || !orders.length) {
    return `
      <section class="page-heading">
        <div>
          <h2>Laboratory Reports</h2>
          <p>Your verified and released laboratory test results.</p>
        </div>
      </section>
      <section class="admin-state state-empty">
        <h2>No laboratory reports available</h2>
        <p>Verified laboratory reports will appear here once your results are released by the laboratory.</p>
      </section>`;
  }

  const cards = orders.map((order) => {
    const results = resultsMap.get(String(order._id)) || [];
    const doctor = order.doctorId || {};
    const doctorName = doctor.userId?.name || doctor.name || "Attending Physician";
    const specialty = doctor.specialisation || "General";
    const testsOrdered = (order.tests || []).map((t) => esc(t.name)).join(", ") || "—";

    const resultsRows = results
      .filter((r) => r.status === "RELEASED")
      .map((r) => {
        const testName = (order.tests || []).find((t) => String(t.testId) === String(r.testId))?.name || "—";
        const flagColor = r.abnormalFlag === "CRITICAL"
          ? "#D14343"
          : r.abnormalFlag === "HIGH" || r.abnormalFlag === "LOW"
          ? "#D97706"
          : "var(--success)";
        const flagLabel = r.abnormalFlag || "Normal";

        return `
          <tr>
            <td><strong>${esc(testName)}</strong></td>
            <td><strong>${esc(r.value)}</strong></td>
            <td>${esc(r.units || "—")}</td>
            <td><small style="color:var(--muted);">${esc(r.referenceRange || "—")}</small></td>
            <td><span style="font-weight:700;color:${flagColor};font-size:12px;">${esc(flagLabel)}</span></td>
          </tr>`;
      }).join("");

    return `
      <article class="data-panel" style="margin-bottom:1.25rem;border:1px solid var(--border);border-radius:8px;padding:1.25rem;">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:1rem;flex-wrap:wrap;border-bottom:1px solid var(--border);padding-bottom:12px;margin-bottom:14px;">
          <div>
            <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
              <strong style="font-size:15px;color:var(--primary);font-family:monospace;">${esc(order.orderNumber)}</strong>
              ${statusBadge(order.status)}
              <span style="font-size:12px;font-weight:700;color:${PRIORITY_COLOR[order.priority] || "var(--text-secondary)"};">${esc(order.priority || "ROUTINE")}</span>
            </div>
            <div style="color:var(--muted);font-size:13px;margin-top:4px;">
              <span><strong>Ordered by:</strong> Dr. ${esc(doctorName)} (${esc(specialty)})</span>
              <span style="margin-left:14px;"><strong>Date:</strong> ${fmt(order.orderedAt || order.createdAt)}</span>
            </div>
            <div style="color:var(--muted);font-size:12px;margin-top:4px;">
              <strong>Tests:</strong> ${testsOrdered}
            </div>
          </div>
        </div>

        ${resultsRows.length
          ? `<div style="border:1px solid var(--border);border-radius:6px;overflow-x:auto;">
              <table class="data-table" style="margin:0;width:100%;font-size:13px;">
                <thead>
                  <tr>
                    <th>Test</th>
                    <th>Result</th>
                    <th>Units</th>
                    <th>Reference Range</th>
                    <th>Interpretation</th>
                  </tr>
                </thead>
                <tbody>${resultsRows}</tbody>
              </table>
            </div>`
          : `<p style="color:var(--muted);font-size:13px;margin:0;">Results are not yet available for this order.</p>`
        }
      </article>`;
  }).join("");

  return `
    <section class="page-heading">
      <div>
        <h2>Laboratory Reports</h2>
        <p>Your verified and released laboratory test results.</p>
      </div>
    </section>
    <section>${cards}</section>`;
};
