export type PrintOptions = {
  title: string;
  subtitle?: string;
  meta?: string[];
  columns?: string[];
  rows?: (string | number)[][];
  summary?: { label: string; value: string }[];
};

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (char) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  }[char] as string));
}

/**
 * Abre el diálogo de impresión del navegador con un documento limpio y con estilos,
 * para que el usuario pueda "Guardar como PDF" sin dependencias externas.
 */
export function printReport({ title, subtitle, meta = [], columns = [], rows = [], summary = [] }: PrintOptions) {
  const frame = document.createElement("iframe");
  frame.setAttribute("aria-hidden", "true");
  frame.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0;";
  document.body.appendChild(frame);

  const summaryHtml = summary.length
    ? `<section class="summary">${summary
        .map((item) => `<div><span>${escapeHtml(item.label)}</span><strong>${escapeHtml(item.value)}</strong></div>`)
        .join("")}</section>`
    : "";

  const tableHtml = rows.length
    ? `<table><thead><tr>${columns
        .map((column) => `<th>${escapeHtml(column)}</th>`)
        .join("")}</tr></thead><tbody>${rows
        .map(
          (row) =>
            `<tr>${row
              .map((cell, index) => `<td${index === 0 ? ' class="strong"' : ""}>${escapeHtml(String(cell))}</td>`)
              .join("")}</tr>`,
        )
        .join("")}</tbody></table>`
    : `<p class="empty">Sin datos registrados.</p>`;

  const metaHtml = meta.length ? `<p class="meta">${meta.map(escapeHtml).join(" · ")}</p>` : "";

  const html = `<!doctype html><html lang="es"><head><meta charset="utf-8" /><title>${escapeHtml(title)}</title><style>${PRINT_CSS}</style></head><body>
    <header>
      <div>
        <span class="brand">Supply</span>
        <h1>${escapeHtml(title)}</h1>
        ${subtitle ? `<p class="subtitle">${escapeHtml(subtitle)}</p>` : ""}
      </div>
      <p class="date">Generado: ${escapeHtml(new Date().toLocaleString("es-VE"))}</p>
    </header>
    ${metaHtml}${summaryHtml}${tableHtml}
    <footer>Documento generado por Supply · Inventory &amp; Sales</footer>
  </body></html>`;

  const doc = frame.contentDocument;
  const win = frame.contentWindow;
  if (!doc || !win) {
    frame.remove();
    return;
  }

  doc.open();
  doc.write(html);
  doc.close();

  window.setTimeout(() => {
    win.focus();
    win.print();
    window.setTimeout(() => frame.remove(), 1000);
  }, 150);
}

const PRINT_CSS = `
  * { box-sizing: border-box; }
  body { margin: 0; padding: 40px; font-family: "Inter", system-ui, -apple-system, sans-serif; color: #0f172a; }
  header { display: flex; align-items: flex-start; justify-content: space-between; gap: 24px; border-bottom: 2px solid #0284c7; padding-bottom: 16px; }
  .brand { display: inline-block; font-weight: 800; letter-spacing: -0.02em; color: #0284c7; }
  h1 { margin: 8px 0 0; font-size: 24px; letter-spacing: -0.02em; }
  .subtitle { margin: 4px 0 0; font-size: 13px; color: #64748b; }
  .date { margin: 0; font-size: 12px; color: #64748b; white-space: nowrap; }
  .meta { margin: 16px 0 0; font-size: 12px; color: #64748b; }
  .summary { display: flex; flex-wrap: wrap; gap: 12px; margin: 20px 0; }
  .summary div { flex: 1 1 140px; border: 1px solid #e2e8f0; border-radius: 12px; padding: 12px 14px; }
  .summary span { display: block; font-size: 11px; text-transform: uppercase; letter-spacing: 0.06em; color: #64748b; }
  .summary strong { display: block; margin-top: 6px; font-size: 18px; }
  table { width: 100%; border-collapse: collapse; margin-top: 20px; font-size: 12px; }
  th { text-align: left; text-transform: uppercase; letter-spacing: 0.04em; font-size: 10px; color: #64748b; border-bottom: 1px solid #e2e8f0; padding: 8px 10px; }
  td { padding: 9px 10px; border-bottom: 1px solid #f1f5f9; }
  td.strong { font-weight: 700; }
  .empty { margin-top: 24px; font-size: 13px; color: #64748b; }
  footer { margin-top: 32px; padding-top: 12px; border-top: 1px solid #e2e8f0; font-size: 11px; color: #94a3b8; }
  @page { margin: 18mm; }
`;
