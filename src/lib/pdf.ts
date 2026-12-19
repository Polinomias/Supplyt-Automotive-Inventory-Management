import type { PrintOptions } from "./print";

/**
 * Genera un archivo PDF real del reporte y lo descarga en el equipo.
 *
 * `jspdf` se carga bajo demanda (import dinámico), así que la app no crece
 * mientras el usuario no exporte nada. Si la descarga falla (por ejemplo sin
 * conexión), el llamador puede caer al diálogo de impresión como respaldo.
 */

const SKY = [2, 132, 199] as const;
const INK = [15, 23, 42] as const;
const SLATE = [100, 116, 139] as const;
const LINE = [226, 232, 240] as const;
const SOFT = [241, 245, 249] as const;
const LIGHT = [148, 163, 184] as const;

const MARGIN = 40;
const PAGE_W = 595.28;
const PAGE_H = 841.89;
const CONTENT_BOTTOM = PAGE_H - MARGIN - 30;
const CELL_PAD = 10;

/** Nombre de archivo sugerido para el reporte (ej. "historial-de-ventas.pdf"). */
export function reportFileName(title: string) {
  const slug = title
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return `${slug || "reporte"}.pdf`;
}

/** ¿La celda es una cifra (dinero, cantidad, porcentaje)? Se alinea a la derecha. */
function isNumeric(value: string) {
  return /^(Bs\.|\$)?\s*-?[\d.,]+\s*%?$/.test(value.trim());
}

export async function downloadReport(report: PrintOptions): Promise<Uint8Array> {
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF({ unit: "pt", format: "a4", compress: false });

  const title = report.title;
  const subtitle = report.subtitle ?? "";
  const meta = report.meta ?? [];
  const columns = report.columns ?? [];
  const rows = report.rows ?? [];
  const summary = report.summary ?? [];
  const usable = PAGE_W - MARGIN * 2;

  // Ancho de un texto con la fuente indicada (la fuente queda aplicada).
  const textWidth = (value: string, size: number, bold = false) => {
    doc.setFont("helvetica", bold ? "bold" : "normal");
    doc.setFontSize(size);
    return doc.getTextWidth(value);
  };

  // Recorta el texto con "…" para que quepa en su celda sin pisar a la siguiente.
  const fit = (value: string, size: number, maxWidth: number, bold = false) => {
    if (textWidth(value, size, bold) <= maxWidth) return value;
    let cut = value.length - 1;
    while (cut > 1 && textWidth(`${value.slice(0, cut)}…`, size, bold) > maxWidth) cut -= 1;
    return `${value.slice(0, cut)}…`;
  };

  // ---- Anchos de columna: el contenido manda, repartiendo lo que sobre.
  const widths = columns.map((column, index) => {
    let widest = textWidth(column, 9, true);
    for (const row of rows) {
      widest = Math.max(widest, textWidth(String(row[index] ?? ""), 10, index === 0));
    }
    return Math.min(Math.max(widest + CELL_PAD * 2, 56), usable * 0.55);
  });
  const totalWidth = widths.reduce((sum, width) => sum + width, 0);
  if (totalWidth > usable) {
    const scale = usable / totalWidth;
    for (let index = 0; index < widths.length; index++) widths[index] *= scale;
  } else if (totalWidth < usable) {
    const extra = (usable - totalWidth) / Math.max(1, widths.length);
    for (let index = 0; index < widths.length; index++) widths[index] += extra;
  }
  const positions: number[] = [];
  for (let index = 0, x = MARGIN; index < widths.length; index++) {
    positions.push(x);
    x += widths[index];
  }

  // Una columna se alinea a la derecha cuando casi todas sus celdas son cifras.
  const numericColumns = columns.map((_, index) => {
    const sample = rows.slice(0, 40).map((row) => String(row[index] ?? ""));
    if (!sample.length) return false;
    return sample.filter((cell) => isNumeric(cell)).length / sample.length >= 0.6;
  });

  let y = MARGIN + 6;

  // ---- Encabezado.
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.setTextColor(...SKY);
  doc.text("Supply", MARGIN, y);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(...LIGHT);
  doc.text(`Generado: ${new Date().toLocaleString("es-VE")}`, PAGE_W - MARGIN, y, { align: "right" });

  y += 24;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(20);
  doc.setTextColor(...INK);
  doc.text(fit(title, 20, usable - 170), MARGIN, y);

  if (subtitle) {
    y += 15;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);
    doc.setTextColor(...SLATE);
    doc.text(fit(subtitle, 10, usable), MARGIN, y);
  }
  y += 12;
  doc.setDrawColor(...SKY);
  doc.setLineWidth(2);
  doc.line(MARGIN, y, PAGE_W - MARGIN, y);
  y += 14;

  if (meta.length) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.setTextColor(...SLATE);
    doc.text(fit(meta.join(" · "), 9, usable), MARGIN, y);
    y += 14;
  }

  // ---- Resumen en tarjetas.
  if (summary.length) {
    const gap = 12;
    const perRow = Math.min(summary.length, 4);
    const chipW = (usable - gap * (perRow - 1)) / perRow;
    const chipH = 46;
    for (let index = 0; index < summary.length; index += perRow) {
      if (y + chipH > CONTENT_BOTTOM) {
        doc.addPage();
        y = MARGIN;
      }
      summary.slice(index, index + perRow).forEach((item, offset) => {
        const chipX = MARGIN + offset * (chipW + gap);
        doc.setDrawColor(...LINE);
        doc.setLineWidth(1);
        doc.roundedRect(chipX, y, chipW, chipH, 8, 8, "S");
        doc.setFont("helvetica", "bold");
        doc.setFontSize(7.5);
        doc.setTextColor(...SLATE);
        doc.text(fit(item.label.toUpperCase(), 7.5, chipW - 24, true), chipX + 12, y + 17);
        const size = textWidth(item.value, 14, true) > chipW - 24 ? 11 : 14;
        doc.setFont("helvetica", "bold");
        doc.setFontSize(size);
        doc.setTextColor(...INK);
        doc.text(fit(item.value, size, chipW - 24, true), chipX + 12, y + 37);
      });
      y += chipH + gap;
    }
    y += 6;
  }

  // ---- Tabla (el encabezado se repite en cada página).
  const headerHeight = 24;
  const rowHeight = 20;

  const drawTableHeader = () => {
    doc.setFillColor(...SOFT);
    doc.rect(MARGIN, y, usable, headerHeight, "F");
    columns.forEach((column, index) => {
      const right = numericColumns[index];
      doc.setFont("helvetica", "bold");
      doc.setFontSize(8.5);
      doc.setTextColor(...SLATE);
      doc.text(
        fit(column.toUpperCase(), 8.5, widths[index] - CELL_PAD * 2, true),
        right ? positions[index] + widths[index] - CELL_PAD : positions[index] + CELL_PAD,
        y + headerHeight / 2 + 3,
        { align: right ? "right" : "left" },
      );
    });
    y += headerHeight;
  };

  const drawRow = (row: (string | number)[]) => {
    if (y + rowHeight > CONTENT_BOTTOM) {
      doc.addPage();
      y = MARGIN;
      drawTableHeader();
    }
    row.forEach((cell, index) => {
      const bold = index === 0;
      const value = fit(String(cell ?? ""), 9.5, widths[index] - CELL_PAD * 2, bold);
      doc.setFont("helvetica", bold ? "bold" : "normal");
      doc.setFontSize(9.5);
      doc.setTextColor(...INK);
      doc.text(value, numericColumns[index] ? positions[index] + widths[index] - CELL_PAD : positions[index] + CELL_PAD, y + 14, { align: numericColumns[index] ? "right" : "left" });
    });
    y += rowHeight;
    doc.setDrawColor(...LINE);
    doc.setLineWidth(0.7);
    doc.line(MARGIN, y - 4, PAGE_W - MARGIN, y - 4);
  };

  if (rows.length && columns.length) {
    if (y + headerHeight > CONTENT_BOTTOM) {
      doc.addPage();
      y = MARGIN;
    }
    drawTableHeader();
    rows.forEach(drawRow);
  } else if (columns.length || !summary.length) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);
    doc.setTextColor(...SLATE);
    doc.text("Sin datos registrados.", MARGIN, y + 12);
    y += 24;
  }

  // ---- Pie de página en todas las hojas.
  const pages = doc.getNumberOfPages();
  for (let page = 1; page <= pages; page++) {
    doc.setPage(page);
    doc.setDrawColor(...LINE);
    doc.setLineWidth(1);
    doc.line(MARGIN, PAGE_H - MARGIN - 16, PAGE_W - MARGIN, PAGE_H - MARGIN - 16);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    doc.setTextColor(...LIGHT);
    doc.text("Documento generado por Supply · Sistema de Inventario", MARGIN, PAGE_H - MARGIN - 3);
    doc.text(`Página ${page} de ${pages}`, PAGE_W - MARGIN, PAGE_H - MARGIN - 3, { align: "right" });
  }

  const bytes = new Uint8Array(doc.output("arraybuffer"));
  doc.save(reportFileName(title));
  return bytes;
}
