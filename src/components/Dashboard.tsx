import { useMemo, useState } from "react";
import { AlertTriangle, ArrowRight, Boxes, CircleDollarSign, PackageX, Plus, ShoppingCart, TrendingUp, Warehouse } from "lucide-react";
import { Area, AreaChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { Product, Sale, User } from "../types";
import { Badge, Button, Card } from "./ui";
import { categoryDistribution, salesSeries, saleTime, type TrendRange } from "../lib/analytics";
import { money } from "../lib/format";
import { firstName, greetingFor, longDateFor } from "../lib/profile";
import { can } from "../lib/permissions";

const tones: Record<string, string> = { sky: "bg-sky-50 text-sky-600 dark:bg-sky-950", blue: "bg-sky-50 text-sky-600 dark:bg-sky-950", amber: "bg-amber-50 text-amber-600 dark:bg-amber-950", rose: "bg-rose-50 text-rose-600 dark:bg-rose-950", emerald: "bg-emerald-50 text-emerald-600 dark:bg-emerald-950" };

export default function Dashboard({ navigate, products, sales, user }: { navigate: (page: string) => void; products: Product[]; sales: Sale[]; user: User }) {
  const [range, setRange] = useState<TrendRange>("7");
  const categories = useMemo(() => categoryDistribution(sales, products), [sales, products]);
  const trend = useMemo(() => salesSeries(sales, range), [sales, range]);
  const today = new Date();
  const salesToday = sales.filter((sale) => { const time = saleTime(sale); return time !== null && time.toDateString() === today.toDateString(); }).reduce((sum, sale) => sum + sale.total, 0);
  const salesMonth = sales.filter((sale) => { const time = saleTime(sale); return time !== null && time.getFullYear() === today.getFullYear() && time.getMonth() === today.getMonth(); }).reduce((sum, sale) => sum + sale.total, 0);
  const lowStock = products.filter((product) => product.status === "low_stock").length;
  const outOfStock = products.filter((product) => product.status === "out_of_stock").length;
  const categoryCount = new Set(products.map((product) => product.category)).size;
  const metrics = [
    { label: "Ventas de hoy", value: money(salesToday), delta: "0%", icon: CircleDollarSign, tone: "sky" },
    { label: "Ventas del mes", value: money(salesMonth), delta: "0%", icon: TrendingUp, tone: "blue" },
    { label: "Stock bajo", value: String(lowStock), delta: lowStock ? "Requieren reposición" : "Sin alertas", icon: AlertTriangle, tone: "amber" },
    { label: "Agotados", value: String(outOfStock), delta: outOfStock ? "Sin existencias" : "Ninguno", icon: PackageX, tone: "rose" },
    { label: "Productos", value: String(products.length), delta: `${categoryCount} categorías`, icon: Boxes, tone: "emerald" },
  ];
  // Los accesos rápidos respetan los permisos del rol.
  const quickActions = ([
    [ShoppingCart, "Nueva venta", "Ventas", "sell"],
    [Boxes, "Agregar producto", "Inventario", "manageInventory"],
    [Warehouse, "Entrada de mercancía", "Inventario", "manageInventory"],
  ] as const).filter(([, , , ability]) => can(user.role, ability));
  return <div className="space-y-6">
    <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end"><div><p className="text-sm text-slate-500">{longDateFor()}</p><h1 className="mt-1 text-2xl font-extrabold tracking-tight sm:text-3xl">{greetingFor()}, {firstName(user.name)}</h1><p className="mt-1 text-sm text-slate-500">Aquí tienes el resumen de tu operación.</p></div>{can(user.role, "sell") && <Button onClick={() => navigate("Ventas")}><Plus size={17} /> Nueva venta</Button>}</div>
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">{metrics.map(({ label, value, delta, icon: Icon, tone }) => <Card key={label} className="p-5"><div className="flex items-start justify-between"><div className={`rounded-xl p-2.5 ${tones[tone]}`}><Icon size={20} /></div>{tone !== "amber" && tone !== "rose" && <Badge tone="success">{delta}</Badge>}</div><p className="mt-5 text-2xl font-extrabold tracking-tight">{value}</p><p className="mt-1 text-xs font-medium text-slate-500">{label}</p>{(tone === "amber" || tone === "rose") && <p className="mt-2 text-[11px] text-slate-400">{delta}</p>}</Card>)}</div>
    <div className="grid gap-6 xl:grid-cols-[1.7fr_1fr]">
      <Card className="p-5 sm:p-6"><div className="mb-6 flex items-center justify-between"><div><h2 className="font-bold">Rendimiento de ventas</h2><p className="text-xs text-slate-500">Ingresos de los últimos {range === "12" ? "12 meses" : `${range} días`}</p></div><select value={range} onChange={(event) => setRange(event.target.value as TrendRange)} className="rounded-lg border border-slate-200 bg-transparent px-3 py-2 text-xs dark:border-neutral-700"><option value="7">7 días</option><option value="30">30 días</option><option value="12">12 meses</option></select></div><div className="h-72"><ResponsiveContainer width="100%" height="100%"><AreaChart data={trend}><defs><linearGradient id="sales" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#0284c7" stopOpacity={.28}/><stop offset="100%" stopColor="#0284c7" stopOpacity={0}/></linearGradient></defs><CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" /><XAxis dataKey="name" axisLine={false} tickLine={false} tick={{fontSize: 11, fill: "#94a3b8"}} /><YAxis axisLine={false} tickLine={false} tick={{fontSize: 11, fill: "#94a3b8"}} tickFormatter={(v) => v >= 1000 ? `$${Math.round(v / 1000)}k` : `$${v}`} /><Tooltip formatter={(v) => [`$${Number(v).toLocaleString()}`, "Ventas"]} contentStyle={{borderRadius: 12, border: "1px solid #e2e8f0"}} /><Area type="monotone" dataKey="sales" stroke="#0284c7" strokeWidth={3} fill="url(#sales)" /></AreaChart></ResponsiveContainer></div></Card>
      <Card className="p-5 sm:p-6"><h2 className="font-bold">Ventas por categoría</h2><p className="text-xs text-slate-500">Distribución del mes actual</p><div className="h-44">{categories.some((entry) => entry.value > 0) ? <ResponsiveContainer width="100%" height="100%"><PieChart><Pie data={categories} dataKey="value" innerRadius={53} outerRadius={76} paddingAngle={3}>{categories.map((entry) => <Cell key={entry.name} fill={entry.color} />)}</Pie><Tooltip /></PieChart></ResponsiveContainer> : <div className="flex h-full items-center justify-center rounded-xl bg-slate-50 text-xs font-semibold text-slate-400 dark:bg-neutral-800">Sin ventas registradas</div>}</div><div className="grid grid-cols-2 gap-3">{categories.slice(0,4).map(c => <div key={c.name} className="flex items-center gap-2 text-xs"><span className="h-2.5 w-2.5 rounded-full" style={{backgroundColor:c.color}}/><span className="text-slate-500">{c.name}</span><b className="ml-auto">{c.value}%</b></div>)}{!categories.length && <p className="col-span-2 text-xs text-slate-400">Aún no hay ventas por categoría.</p>}</div></Card>
    </div>
    <div className="grid gap-6 lg:grid-cols-3">
      <Card className="p-5 lg:col-span-2"><div className="mb-4 flex items-center justify-between"><div><h2 className="font-bold">Alertas de inventario</h2><p className="text-xs text-slate-500">Productos que requieren reposición</p></div><button onClick={() => navigate("Inventario")} className="flex items-center gap-1 text-xs font-bold text-sky-600 dark:text-sky-400">Ver inventario <ArrowRight size={14}/></button></div>{products.filter(p => p.status !== "in_stock").length ? <div className="space-y-2">{products.filter(p => p.status !== "in_stock").map(p => <div key={p.id} className="flex items-center gap-3 rounded-xl border border-slate-100 p-3 dark:border-neutral-800"><div className={`rounded-lg p-2 ${p.stock ? "bg-amber-50 text-amber-600":"bg-rose-50 text-rose-600"}`}><Warehouse size={17}/></div><div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold">{p.name}</p><p className="text-xs text-slate-400">{p.sku} · {p.branch}</p></div><Badge tone={p.stock ? "warning":"danger"}>{p.stock ? `${p.stock} unidades`:"Agotado"}</Badge></div>)}</div> : <p className="rounded-xl bg-slate-50 p-6 text-center text-sm text-slate-400 dark:bg-neutral-800">Todo tu inventario está en niveles saludables.</p>}</Card>
      <Card className="p-5"><h2 className="font-bold">Accesos rápidos</h2><p className="mb-4 text-xs text-slate-500">Operaciones frecuentes</p><div className="space-y-3">{quickActions.map(([Icon,label,page]) => { const I = Icon as typeof ShoppingCart; return <button key={String(label)} onClick={() => navigate(String(page))} className="flex w-full items-center gap-3 rounded-xl border border-slate-200 p-3 text-left text-sm font-semibold transition-colors hover:border-sky-200 hover:bg-sky-50 dark:border-neutral-700 dark:hover:bg-sky-950"><span className="rounded-lg bg-slate-100 p-2 text-sky-600 dark:text-sky-400 dark:bg-neutral-800"><I size={17}/></span>{String(label)}<ArrowRight size={15} className="ml-auto text-slate-400"/></button>})}</div></Card>
    </div>
  </div>;
}
