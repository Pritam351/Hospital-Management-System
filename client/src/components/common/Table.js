const esc = (value) => String(value ?? "—").replace(/[&<>"]/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[char]);
export const statusBadge = (value) => {
  const label = String(value || "—").replace(/_/g, " ");
  const tone = /APPROVED|ACTIVE|VERIFIED|COMPLETED|PAID|RELEASED|SIGNED/.test(label) ? "success" : /PENDING|ISSUED|PROCESSING|CHECKED/.test(label) ? "warning" : /CANCEL|REJECT|INACTIVE|FAILED/.test(label) ? "danger" : "neutral";
  return `<span class="status-badge ${tone}">${esc(label)}</span>`;
};
export const dataTable = ({ columns, rows, emptyText = "No records are available." }) =>
  rows.length ? `<div class="table-scroll"><table class="data-table"><thead><tr>${columns.map((column) => `<th>${esc(column.label)}</th>`).join("")}</tr></thead><tbody>${rows.map((row) => `<tr>${columns.map((column) => `<td>${column.status ? statusBadge(row[column.key]) : esc(column.render ? column.render(row) : row[column.key])}</td>`).join("")}</tr>`).join("")}</tbody></table></div>` : `<section class="admin-state"><h2>No records</h2><p>${esc(emptyText)}</p></section>`;
