import { useMemo } from "react";
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { FileText } from "lucide-react";
import type { Sale } from "../types";
import { Badge, Button, Card } from "./ui";
import { PageTitle } from "./shared";
import { averageTicket, revenueComparison, sumSubtotals, sumTaxes } from "../lib/analytics";
import { usePdfExport } from "./PdfExportModal";
import { money } from "../lib/format";

export function Profits({ sales }: { sales: Sale[] }) {
  const pdf = usePdfExport();
  // Ingresos reales por día de esta semana frente a la anterior para el gráfico.
  const evolution = useMemo(() => revenueComparison(sales, 7), [sales]);
  const metrics = [
    ["Ingresos netos", money(sumSubtotals(sales))],
    ["IVA generado", money(sumTaxes(sales))],
    ["Ticket promedio", money(averageTicket(sales))],
    ["Transacciones", String(sales.length)],
  ];

  function exportPdf() {
    pdf.exportar({
      title: "Reporte de ganancias",
      subtitle: `${sales.length} transacciones`,
      columns: ["ID", "Fecha", "Cliente", "Subtotal", "IVA", "Total"],
      rows: sales.map((sale) => [sale.id, sale.date, sale.customer, money(sale.subtotal), money(sale.tax), money(sale.total)]),
      summary: metrics.map(([label, value]) => ({ label, value })),
    });
  }

  return <div className="space-y-6">
    <PageTitle title="Ganancias" subtitle="Monitorea ingresos, impuestos y rentabilidad." action={<Button onClick={exportPdf}><FileText size={17}/> Reporte PDF</Button>} />
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{metrics.map(([label, value], index) => <Card key={label} className="p-5"><p className="text-xs font-semibold text-slate-500">{label}</p><p className="mt-3 text-2xl font-extrabold">{value}</p><Badge tone={index > 1 ? "success" : "info"}>0% este mes</Badge></Card>)}</div>
    <Card className="p-6"><h2 className="font-bold">Evolución de ingresos</h2><p className="mb-5 text-xs text-slate-500">Ingresos de los últimos 7 días comparados con la semana anterior</p><div className="h-80"><ResponsiveContainer width="100%" height="100%"><BarChart data={evolution}><CartesianGrid strokeDasharray="3 3" vertical={false}/><XAxis dataKey="name" axisLine={false} tickLine={false}/><YAxis axisLine={false} tickLine={false}/><Tooltip/><Legend/><Bar dataKey="sales" name="Esta semana" fill="#0284c7" radius={[6,6,0,0]}/><Bar dataKey="previous" name="Semana anterior" fill="#cbd5e1" radius={[6,6,0,0]}/></BarChart></ResponsiveContainer></div></Card>
    <Card className="p-5"><p className="text-sm text-slate-500">Las ganancias netas requieren registrar el costo de cada producto. Cuando incorpores costos podrás ver aquí tu margen real.</p></Card>
    {pdf.dialog}
  </div>;
}
