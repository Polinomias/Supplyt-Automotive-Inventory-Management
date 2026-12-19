import PDFDocument from "pdfkit";
import type { ventaService } from "./service";

export type ComprobanteData = Awaited<ReturnType<typeof ventaService.comprobante>>;

const MARGIN = 40;
const PAGE_WIDTH = 595.28;
const CONTENT_WIDTH = PAGE_WIDTH - MARGIN * 2;

function money(value: number): string {
  return value.toFixed(2);
}

function fmtDate(value: Date | string): string {
  const date = typeof value === "string" ? new Date(value) : value;
  return date.toLocaleString("es-VE", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/** Genera el PDF del comprobante/factura de una venta. */
export function generarComprobantePdf(data: ComprobanteData): Promise<Buffer> {
  const { empresa, comprobante } = data;

  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: "A4", margin: MARGIN });
    const chunks: Buffer[] = [];
    doc.on("data", (chunk: Buffer) => chunks.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);

    // ── Encabezado ────────────────────────────────────────────
    doc.font("Helvetica-Bold").fontSize(20).text(empresa.nombre, MARGIN, MARGIN);
    doc.font("Helvetica").fontSize(9);
    if (empresa.rif) doc.text(`RIF: ${empresa.rif}`);
    if (empresa.direccion) doc.text(empresa.direccion);
    if (empresa.telefono) doc.text(`Tel: ${empresa.telefono}`);

    doc.font("Helvetica-Bold").fontSize(16).text("COMPROBANTE", MARGIN, MARGIN, {
      align: "right",
    });
    doc.font("Helvetica").fontSize(10);
    doc.text(`Folio: ${comprobante.folio}`, MARGIN, MARGIN + 26, { align: "right" });
    doc.text(`Fecha: ${fmtDate(comprobante.fecha)}`, MARGIN, MARGIN + 40, { align: "right" });
    doc.text(`Estado: ${comprobante.estado}`, MARGIN, MARGIN + 54, { align: "right" });

    let y = MARGIN + 90;
    doc.moveTo(MARGIN, y).lineTo(MARGIN + CONTENT_WIDTH, y).strokeColor("#cccccc").stroke();
    y += 10;

    // ── Datos de la venta ─────────────────────────────────────
    doc.font("Helvetica-Bold").fontSize(10).text("Cliente:", MARGIN, y);
    doc.font("Helvetica").text(comprobante.cliente, MARGIN + 60, y);
    doc.font("Helvetica-Bold").text("Sucursal:", MARGIN + 300, y);
    doc.font("Helvetica").text(comprobante.sucursal.nombre, MARGIN + 360, y);
    y += 16;
    doc.font("Helvetica-Bold").text("Atendido por:", MARGIN, y);
    doc.font("Helvetica").text(comprobante.usuario.nombre, MARGIN + 80, y);
    doc.font("Helvetica-Bold").text("Pago:", MARGIN + 300, y);
    doc.font("Helvetica").text(comprobante.metodoPago.nombre, MARGIN + 340, y);
    y += 24;

    // ── Cabecera de tabla ─────────────────────────────────────
    const cols = {
      desc: MARGIN,
      cant: MARGIN + 250,
      precio: MARGIN + 300,
      descP: MARGIN + 380,
      total: MARGIN + 445,
    };
    doc.rect(MARGIN, y, CONTENT_WIDTH, 18).fill("#f3f4f6");
    doc.fillColor("#111827").font("Helvetica-Bold").fontSize(9);
    doc.text("Descripción", cols.desc + 4, y + 5);
    doc.text("Cant.", cols.cant, y + 5, { width: 40, align: "right" });
    doc.text("P. Unit", cols.precio, y + 5, { width: 70, align: "right" });
    doc.text("Desc.", cols.descP, y + 5, { width: 55, align: "right" });
    doc.text("Total", cols.total, y + 5, { width: 70, align: "right" });
    y += 22;

    // ── Filas ─────────────────────────────────────────────────
    doc.font("Helvetica").fontSize(9);
    for (const item of comprobante.items) {
      if (y > 720) {
        doc.addPage();
        y = MARGIN;
      }
      doc.fillColor("#111827");
      doc.text(`${item.nombre}`, cols.desc + 4, y, { width: 240 });
      doc.text(String(item.cantidad), cols.cant, y, { width: 40, align: "right" });
      doc.text(money(item.precioUnitario), cols.precio, y, { width: 70, align: "right" });
      doc.text(money(item.descuento), cols.descP, y, { width: 55, align: "right" });
      doc.text(money(item.total), cols.total, y, { width: 70, align: "right" });
      const rows = Math.max(1, Math.ceil(item.nombre.length / 42));
      y += 14 * rows;
    }

    y += 4;
    doc.moveTo(MARGIN, y).lineTo(MARGIN + CONTENT_WIDTH, y).strokeColor("#cccccc").stroke();
    y += 10;

    // ── Totales ───────────────────────────────────────────────
    const labelX = MARGIN + 320;
    const valueX = MARGIN + 420;
    doc.font("Helvetica").fontSize(10);
    const lineaTotal = (label: string, value: string, bold = false) => {
      doc.font(bold ? "Helvetica-Bold" : "Helvetica");
      doc.text(label, labelX, y);
      doc.text(value, valueX, y, { width: 120, align: "right" });
      y += 16;
    };
    lineaTotal("Subtotal:", `${comprobante.moneda} ${money(comprobante.subtotal)}`);
    lineaTotal("Descuento:", `${comprobante.moneda} ${money(comprobante.descuento)}`);
    lineaTotal("Impuesto:", `${comprobante.moneda} ${money(comprobante.impuesto)}`);
    lineaTotal("TOTAL:", `${comprobante.moneda} ${money(comprobante.total)}`, true);
    if (comprobante.moneda !== "BS") {
      lineaTotal("Total (BS):", `BS ${money(comprobante.totalBs)}`);
    }

    if (comprobante.estado === "ANULADA") {
      y += 10;
      doc
        .fillColor("#b91c1c")
        .font("Helvetica-Bold")
        .fontSize(11)
        .text(`*** VENTA ANULADA — ${comprobante.motivoAnulacion ?? ""} ***`, MARGIN, y, {
          align: "center",
          width: CONTENT_WIDTH,
        });
    }

    doc
      .fillColor("#6b7280")
      .font("Helvetica")
      .fontSize(8)
      .text(
        "Documento generado por Supply — Sistema de inventario y ventas.",
        MARGIN,
        780,
        { align: "center", width: CONTENT_WIDTH }
      );

    doc.end();
  });
}
