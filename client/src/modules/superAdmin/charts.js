export const esc = (value = "") =>
  String(value ?? "").replace(/[&<>"]/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[char]);

export const formatCurrency = (amount) => {
  const num = Number(amount) || 0;
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(num);
};

export const formatNumber = (num) => new Intl.NumberFormat("en-IN").format(Number(num) || 0);

export const formatMonthLabel = (ym) => {
  if (!ym || !ym.includes("-")) return ym || "";
  const [y, m] = ym.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1, 1));
  return d.toLocaleDateString("en-IN", { month: "short", year: "2-digit", timeZone: "UTC" });
};

export const renderTrendBarChart = (
  items = [],
  {
    labelKey = "month",
    valueKey = "count",
    secondaryKey = null,
    primaryLabel = "Total",
    secondaryLabel = "Secondary",
    color = "var(--primary)",
    secondaryColor = "var(--success)",
    formatValue = formatNumber,
    emptyText = "No data available for the selected range.",
  } = {}
) => {
  if (!items.length) {
    return `<div class="sa-chart-empty">${esc(emptyText)}</div>`;
  }

  const maxVal = Math.max(
    1,
    ...items.map((item) => Math.max(Number(item[valueKey]) || 0, secondaryKey ? Number(item[secondaryKey]) || 0 : 0))
  );

  const legend = secondaryKey
    ? `<div class="sa-chart-legend">
        <span><i style="background:${color}"></i>${esc(primaryLabel)}</span>
        <span><i style="background:${secondaryColor}"></i>${esc(secondaryLabel)}</span>
      </div>`
    : "";

  return `
    ${legend}
    <div class="sa-vchart">
      ${items
        .map((item) => {
          const val = Number(item[valueKey]) || 0;
          const pct = Math.max(Math.round((val / maxVal) * 100), val > 0 ? 4 : 0);
          const secVal = secondaryKey ? Number(item[secondaryKey]) || 0 : 0;
          const secPct = secondaryKey ? Math.max(Math.round((secVal / maxVal) * 100), secVal > 0 ? 4 : 0) : 0;
          const label = labelKey === "month" ? formatMonthLabel(item[labelKey]) : item[labelKey];
          return `
            <div class="sa-vchart-col" title="${esc(label)}: ${esc(formatValue(val))}${secondaryKey ? ` | ${esc(secondaryLabel)}: ${esc(formatValue(secVal))}` : ""}">
              <div class="sa-vchart-val">${esc(formatValue(val))}</div>
              <div class="sa-vchart-bars">
                <div class="sa-vchart-bar" style="height:${pct}%;background:${color};"></div>
                ${secondaryKey ? `<div class="sa-vchart-bar" style="height:${secPct}%;background:${secondaryColor};"></div>` : ""}
              </div>
              <div class="sa-vchart-label">${esc(label)}</div>
            </div>
          `;
        })
        .join("")}
    </div>
  `;
};

export const renderHorizontalBarChart = (
  items = [],
  {
    labelKey = "name",
    subLabelKey = "code",
    valueKey = "value",
    color = "var(--primary)",
    formatValue = formatNumber,
    emptyText = "No comparison data available.",
  } = {}
) => {
  if (!items.length) {
    return `<div class="sa-chart-empty">${esc(emptyText)}</div>`;
  }

  const maxVal = Math.max(1, ...items.map((i) => Number(i[valueKey]) || 0));

  return `
    <div class="sa-hchart">
      ${items
        .map((item) => {
          const val = Number(item[valueKey]) || 0;
          const pct = Math.max(Math.round((val / maxVal) * 100), val > 0 ? 2 : 0);
          const sub = subLabelKey && item[subLabelKey] ? ` <small>(${esc(item[subLabelKey])})</small>` : "";
          return `
            <div class="sa-hchart-row">
              <div class="sa-hchart-meta">
                <span><strong>${esc(item[labelKey])}</strong>${sub}</span>
                <span class="sa-hchart-num">${esc(formatValue(val))}</span>
              </div>
              <div class="sa-hchart-track">
                <div class="sa-hchart-fill" style="width:${pct}%;background:${color};"></div>
              </div>
            </div>
          `;
        })
        .join("")}
    </div>
  `;
};
