import { useMemo, useState } from "react";
import { History, Search } from "lucide-react";
import type { InventoryHistoryAction, InventoryHistoryEntry } from "../types";
import { Badge, Card, EmptyState, Input, Select } from "./ui";
import { PageTitle } from "./shared";
import { timeAgo } from "../lib/notifications";
import { stagger } from "../lib/motion";

/** Etiqueta y color de cada tipo de evento. */
const ACTION_META: Record<InventoryHistoryAction, { label: string; tone: "success" | "info" | "neutral" | "danger" | "warning" }> = {
  crear: { label: "Agregado", tone: "success" },
  editar: { label: "Editado", tone: "info" },
  duplicar: { label: "Duplicado", tone: "neutral" },
  eliminar: { label: "Eliminado", tone: "danger" },
  ajuste: { label: "Ajuste de stock", tone: "warning" },
  venta: { label: "Descarga por venta", tone: "info" },
};

const dateTime = new Intl.DateTimeFormat("es-VE", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });

/**
 * Historial de inventario: quién agregó, editó, duplicó, eliminó o ajustó cada
 * repuesto, y las descargas por ventas. Solo el administrador llega aquí (el
 * menú y la guardia de página ya filtran el resto de los roles).
 */
export default function InventoryHistory({ entries }: { entries: InventoryHistoryEntry[] }) {
  const [search, setSearch] = useState("");
  const [action, setAction] = useState("Todas");
  const [user, setUser] = useState("Todos");

  // Del más reciente al más antiguo (se ordena una copia: nunca se muta el estado).
  const sorted = useMemo(() => [...entries].sort((a, b) => b.at.localeCompare(a.at)), [entries]);
  const users = useMemo(() => ["Todos", ...new Set(sorted.map((entry) => entry.user))], [sorted]);
  const actions = useMemo(() => ["Todas", ...new Set(sorted.map((entry) => ACTION_META[entry.action]?.label ?? entry.action))], [sorted]);

  const filtered = useMemo(() => {
    const text = search.trim().toLowerCase();
    return sorted.filter((entry) => {
      if (user !== "Todos" && entry.user !== user) return false;
      if (action !== "Todas" && (ACTION_META[entry.action]?.label ?? entry.action) !== action) return false;
      if (!text) return true;
      return `${entry.product} ${entry.user} ${entry.detail ?? ""}`.toLowerCase().includes(text);
    });
  }, [sorted, search, action, user]);

  const stats = useMemo(() => {
    const last = sorted[0];
    return [
      [String(sorted.length), "Eventos registrados"],
      [String(new Set(sorted.map((entry) => entry.user)).size), "Usuarios con actividad"],
      [String(new Set(sorted.map((entry) => entry.product)).size), "Repuestos involucrados"],
      [last ? timeAgo(Date.parse(last.at)) : "—", "Última actividad"],
    ];
  }, [sorted]);

  return <div className="space-y-6">
    <PageTitle title="Historial de inventario" subtitle="Quién agregó, editó o ajustó cada repuesto, y las descargas por ventas." />
    <div className="grid grid-cols-2 gap-3 md:grid-cols-4">{stats.map(([value, label], index) => <Card key={label} className="enter-up p-4" style={stagger(index, 40)}><p className="text-xl font-extrabold">{value}</p><p className="mt-1 text-xs text-slate-500">{label}</p></Card>)}</div>

    <Card className="overflow-hidden">
      <div className="flex flex-col gap-3 border-b border-slate-100 p-4 md:flex-row dark:border-neutral-800">
        <div className="relative flex-1"><Search size={17} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"/><Input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Buscar por repuesto, usuario o detalle..." className="pl-10"/></div>
        <Select value={action} onChange={(event) => setAction(event.target.value)} className="md:w-56">{actions.map((option) => <option key={option}>{option}</option>)}</Select>
        <Select value={user} onChange={(event) => setUser(event.target.value)} className="md:w-56">{users.map((option) => <option key={option}>{option}</option>)}</Select>
      </div>

      {filtered.length ? <div className="overflow-x-auto"><table className="w-full min-w-[900px] text-left"><thead className="bg-slate-50 text-[11px] uppercase tracking-wider text-slate-500 dark:bg-neutral-950"><tr>{["Fecha", "Usuario", "Acción", "Repuesto", "Detalle"].map((header) => <th key={header} className="px-5 py-3 font-semibold">{header}</th>)}</tr></thead><tbody>{filtered.map((entry, index) => { const meta = ACTION_META[entry.action] ?? { label: entry.action, tone: "neutral" as const }; return <tr key={entry.id} style={stagger(index, 24)} className="enter-up border-t border-slate-100 text-sm hover:bg-slate-50/60 dark:border-neutral-800 dark:hover:bg-neutral-800/40"><td className="whitespace-nowrap px-5 py-4 text-slate-500">{dateTime.format(new Date(entry.at))}</td><td className="px-5 py-4 font-semibold">{entry.user}</td><td className="px-5 py-4"><Badge tone={meta.tone}>{meta.label}</Badge></td><td className="px-5 py-4 font-semibold">{entry.product}</td><td className="max-w-96 truncate px-5 py-4 text-slate-500">{entry.detail || "—"}</td></tr>; })}</tbody></table></div> : <div className="p-6">{entries.length ? <EmptyState icon={<History size={34}/>} title="Ningún evento coincide" description="Prueba con otro término de búsqueda o cambia los filtros."/> : <EmptyState icon={<History size={34}/>} title="Todavía no hay eventos" description="Cuando se agreguen, editen o ajusten repuestos —o se registren ventas— los movimientos quedarán aquí."/>}</div>}
    </Card>

    <Card className="p-5"><p className="text-sm text-slate-500">El historial guarda hasta los últimos 500 movimientos de inventario y solo lo consulta la cuenta administradora. La marca «Agregado por» de cada repuesto también es privada del administrador.</p></Card>
  </div>;
}
