import { useEffect, useState } from "react";
import { HardDriveDownload, Printer } from "lucide-react";
import type { PrintOptions } from "../lib/print";
import { printReport } from "../lib/print";
import { downloadReport, reportFileName } from "../lib/pdf";
import { Modal } from "./ui";

/**
 * Diálogo de exportación: al pedir un reporte PDF el usuario elige entre
 * imprimir (diálogo de impresión del sistema) o descargar el archivo .pdf
 * directamente en su equipo.
 */
export default function PdfExportModal({ report, onClose }: { report: PrintOptions | null; onClose: () => void }) {
  // Se conserva el último reporte para que la animación de cierre no muestre
  // un panel vacío cuando el prop ya volvió a null.
  const [current, setCurrent] = useState<PrintOptions | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => { if (report) setCurrent(report); }, [report]);

  function print() {
    if (!current) return;
    onClose();
    printReport(current);
  }

  async function download() {
    if (!current || busy) return;
    setBusy(true);
    try {
      await downloadReport(current);
    } catch {
      // Sin conexión o sin soporte de descarga: se cae al diálogo de impresión.
      printReport(current);
    } finally {
      setBusy(false);
      onClose();
    }
  }

  const card = "flex flex-col items-start gap-3 rounded-2xl border border-slate-200 p-5 text-left transition-colors hover:border-sky-300 hover:bg-sky-50/60 disabled:cursor-not-allowed disabled:opacity-60 dark:border-neutral-700 dark:hover:border-sky-800 dark:hover:bg-sky-950/30";

  return <Modal open={Boolean(report)} title="Exportar PDF" subtitle={current ? `Reporte: ${current.title}` : undefined} onClose={onClose}>
    {current && <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <button type="button" onClick={print} className={card}>
          <span className="rounded-xl bg-sky-50 p-3 text-sky-600 dark:bg-sky-950 dark:text-sky-400"><Printer size={22}/></span>
          <span><b className="block text-sm font-bold">Imprimir</b><span className="mt-1 block text-xs leading-relaxed text-slate-500">Abre el diálogo de impresión para imprimir el reporte o guardarlo como PDF desde ahí.</span></span>
        </button>
        <button type="button" onClick={download} disabled={busy} className={card}>
          <span className="rounded-xl bg-emerald-50 p-3 text-emerald-600 dark:bg-emerald-950 dark:text-emerald-400"><HardDriveDownload size={22}/></span>
          <span><b className="block text-sm font-bold">{busy ? "Generando archivo…" : "Descargar en este equipo"}</b><span className="mt-1 block text-xs leading-relaxed text-slate-500">Genera el archivo PDF y lo guarda directamente en tu equipo.</span></span>
        </button>
      </div>
      <p className="text-xs text-slate-400">El archivo se guardará como <b className="text-slate-500">{reportFileName(current.title)}</b>.</p>
    </div>}
  </Modal>;
}

/** Abre el diálogo de exportación desde cualquier página con reporte PDF. */
export function usePdfExport() {
  const [report, setReport] = useState<PrintOptions | null>(null);
  const dialog = <PdfExportModal report={report} onClose={() => setReport(null)} />;
  return { exportar: setReport, dialog };
}
