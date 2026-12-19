import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { Pencil, Trash2 } from "lucide-react";
import { Badge, Card, EmptyState, Toggle } from "./ui";

export function PageTitle({ title, subtitle, action }: { title: string; subtitle?: string; action?: ReactNode }) {
  return <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
    <div>
      <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">{title}</h1>
      {subtitle && <p className="mt-1 text-sm text-slate-500">{subtitle}</p>}
    </div>
    {action && <div className="flex flex-wrap gap-2">{action}</div>}
  </div>;
}

export function RankCard({ title, items }: { title: string; items: string[][] }) {
  return <Card className="p-5">
    <h2 className="mb-4 font-bold">{title}</h2>
    {items.length ? <div className="space-y-4">{items.map(([label, detail], index) => <div className="flex items-center gap-3" key={label}>
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-xs font-bold dark:bg-neutral-800">{index + 1}</span>
      <p className="min-w-0 flex-1 truncate text-sm font-semibold">{label}</p>
      <p className="shrink-0 text-xs text-slate-500">{detail}</p>
    </div>)}</div> : <p className="py-6 text-center text-sm text-slate-400">Sin datos todavía</p>}
  </Card>;
}

export type SettingsRow = { id: string; name: string; detail: string; active: boolean };

export function SettingsList({ title, subtitle, icon: Icon, rows, onToggle, onEdit, onDelete, action, emptyTitle, emptyDescription }: {
  title: string;
  subtitle: string;
  icon: LucideIcon;
  rows: SettingsRow[];
  onToggle?: (id: string) => void;
  onEdit?: (id: string) => void;
  onDelete?: (id: string) => void;
  action?: ReactNode;
  emptyTitle: string;
  emptyDescription: string;
}) {
  return <div className="space-y-6">
    <PageTitle title={title} subtitle={subtitle} action={action} />
    {rows.length ? <Card className="divide-y divide-slate-100 dark:divide-neutral-800">
      {rows.map((row) => <div className="flex flex-wrap items-center gap-4 p-5" key={row.id}>
        <span className="rounded-xl bg-sky-50 p-3 text-sky-600 dark:bg-sky-950"><Icon size={20} /></span>
        <div className="min-w-0 flex-1"><p className="font-semibold">{row.name}</p><p className="text-xs text-slate-500">{row.detail}</p></div>
        <Badge tone={row.active ? "success" : "neutral"}>{row.active ? "Activo" : "Inactivo"}</Badge>
        <Toggle checked={row.active} onChange={() => onToggle?.(row.id)} label={`Activar ${row.name}`} />
        {onEdit && <button type="button" onClick={() => onEdit(row.id)} aria-label={`Editar ${row.name}`} className="rounded-lg p-2 text-slate-400 transition-colors hover:bg-slate-100 hover:text-sky-600 dark:hover:bg-neutral-800"><Pencil size={16} /></button>}
        {onDelete && <button type="button" onClick={() => onDelete(row.id)} aria-label={`Eliminar ${row.name}`} className="rounded-lg p-2 text-slate-400 transition-colors hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40"><Trash2 size={17} /></button>}
      </div>)}
    </Card> : <EmptyState icon={<Icon size={34} />} title={emptyTitle} description={emptyDescription} />}
  </div>;
}
