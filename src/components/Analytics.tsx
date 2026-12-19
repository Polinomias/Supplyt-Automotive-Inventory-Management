import { useMemo, useState } from "react";
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { BarChart3, FileText } from "lucide-react";
import type { Product, Sale } from "../types";
import { Badge, Button, Card } from "./ui";
import { PageTitle, RankCard } from "./shared";
import { averageTicket, categoryDistribution, revenueComparison, sumSubtotals, topProducts } from "../lib/analytics";
import { usePdfExport } from "./PdfExportModal";
import { money } from "../lib/format";

export function Analytics({ sales, products }: { sales: Sale[]; products: Product[] }) {
  const pdf = usePdfExport();
  const [period, setPeriod] = useState<"semana" | "mes">("semana");
  const items = sales.reduce((sum, sale) => sum + sale.items.reduce((total, item) => total + item.quantity, 0), 0);
  const categories = categoryDistribution(sales, products);
  const top = topProducts(sales, 4);
  // Comparativa real: los días del periodo elegido frente al periodo anterior.
  const comparison = useMemo(() => revenueComparison(sales, period === "semana" ? 7 : 30), [sales, period]);
  const metrics = [
    ["Ventas netas", money(sumSubtotals(sales))],
    ["Ticket promedio", money(averageTicket(sales))],
    ["Transacciones", String(sales.length)],
    ["Artículos vendidos", String(items)],
  ];

  function exportPdf() {
    pdf.exportar({
      title: "Análisis de ventas",
      subtitle: `${sales.length} transacciones · ${items} artículos vendidos`,
      columns: ["Producto", "Unidades vendidas"],
      rows: top.map((entry) => [entry.name, entry.quantity]),
      summary: metrics.map(([label, value]) => ({ label, value })),
    });
  }

  return <div className="space-y-6">
    <PageTitle title="Análisis de ventas" subtitle="Descubre tendencias y oportunidades para tu negocio." action={<Button onClick={exportPdf}><FileText size={17}/> Reporte PDF</Button>} />
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{metrics.map(([label, value]) => <Card className="p-5" key={label}><p className="text-xs font-medium text-slate-500">{label}</p><p className="mt-3 text-2xl font-extrabold">{value}</p><Badge tone="success">0% vs. mes anterior</Badge></Card>)}</div>
    <Card className="p-6"><div className="mb-6 flex items-start justify-between"><div><h2 className="font-bold">Comparativa de ventas</h2><p className="text-xs text-slate-500">Ingresos del periodo actual frente al anterior</p></div><select value={period} onChange={(event) => setPeriod(event.target.value as "semana" | "mes")} className="rounded-lg border border-slate-200 bg-transparent px-3 py-2 text-xs dark:border-neutral-700"><option value="semana">Esta semana</option><option value="mes">Este mes</option></select></div><div className="h-80"><ResponsiveContainer width="100%" height="100%"><BarChart data={comparison}><CartesianGrid strokeDasharray="3 3" vertical={false}/><XAxis dataKey="name" axisLine={false} tickLine={false}/><YAxis axisLine={false} tickLine={false}/><Tooltip contentStyle={{borderRadius:12}}/><Legend/><Bar dataKey="sales" name="Actual" fill="#0284c7" radius={[6,6,0,0]}/><Bar dataKey="previous" name="Anterior" fill="#cbd5e1" radius={[6,6,0,0]}/></BarChart></ResponsiveContainer></div></Card>
    <div className="grid gap-6 lg:grid-cols-2"><RankCard title="Productos más vendidos" items={top.map((entry) => [entry.name, `${entry.quantity} unidades`])}/><RankCard title="Ventas por categoría" items={categories.map((entry) => [entry.name, `${entry.value}% del total`])}/></div>
    {!sales.length && <Card className="flex items-center gap-4 p-5"><span className="rounded-xl bg-sky-50 p-3 text-sky-600 dark:bg-sky-950"><BarChart3 size={20}/></span><p className="text-sm text-slate-500">Registra ventas en el módulo de Ventas para ver aquí tus tendencias.</p></Card>}
    {pdf.dialog}
  </div>;
}
