import { useState } from "react";
import { Building2, Plus, Trash2 } from "lucide-react";
import type { Branch } from "../types";
import { Badge, Button, Card, EmptyState, Field, Input, Modal } from "./ui";
import { PageTitle } from "./shared";

const EMPTY = { name: "", address: "", manager: "", phone: "" };

export function Branches({ branches, onChange }: { branches: Branch[]; onChange: React.Dispatch<React.SetStateAction<Branch[]>> }) {
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Branch | null>(null);
  const [values, setValues] = useState(EMPTY);

  function openNew() {
    setEditing(null);
    setValues(EMPTY);
    setOpen(true);
  }

  function openEdit(branch: Branch) {
    setEditing(branch);
    setValues({ name: branch.name, address: branch.address, manager: branch.manager, phone: branch.phone });
    setOpen(true);
  }

  function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (editing) {
      onChange((current) => current.map((branch) => branch.id === editing.id ? { ...branch, ...values } : branch));
    } else {
      onChange((current) => [...current, { id: crypto.randomUUID(), ...values, active: true, sales: 0, stock: 0 }]);
    }
    setOpen(false);
  }

  function remove() {
    if (!editing) return;
    onChange((current) => current.filter((branch) => branch.id !== editing.id));
    setOpen(false);
  }

  return <div className="space-y-6">
    <PageTitle title="Sucursales" subtitle="Administra ubicaciones, stock y rendimiento." action={<Button onClick={openNew}><Plus size={17}/> Nueva sucursal</Button>} />
    {branches.length ? <div className="grid gap-5 lg:grid-cols-3">{branches.map((branch, index) => <Card key={branch.id} style={{ "--stagger": `${index * 40}ms` } as React.CSSProperties} className="enter-up p-5"><div className="flex justify-between"><span className="rounded-xl bg-sky-50 p-3 text-sky-600 dark:bg-sky-950"><Building2/></span><Badge tone={branch.active ? "success" : "neutral"}>{branch.active ? "Activa" : "Inactiva"}</Badge></div><h2 className="mt-5 text-lg font-bold">{branch.name}</h2><p className="mt-1 text-sm text-slate-500">{branch.address}</p><div className="my-5 grid grid-cols-2 gap-3"><div className="rounded-xl bg-slate-50 p-3 dark:bg-neutral-800"><p className="text-xs text-slate-500">Ventas mes</p><b>${branch.sales.toLocaleString()}</b></div><div className="rounded-xl bg-slate-50 p-3 dark:bg-neutral-800"><p className="text-xs text-slate-500">Unidades</p><b>{branch.stock.toLocaleString()}</b></div></div><p className="text-xs text-slate-500">Encargado</p><p className="text-sm font-semibold">{branch.manager}</p><p className="mt-1 text-xs text-slate-400">{branch.phone}</p><Button variant="secondary" className="mt-5 w-full" onClick={() => openEdit(branch)}>Ver sucursal</Button></Card>)}</div> : <EmptyState icon={<Building2 size={34}/>} title="Aún no hay sucursales" description="Registra tu primera sucursal para organizar el inventario y las ventas." action={<Button onClick={openNew}><Plus size={17}/> Nueva sucursal</Button>}/>}

    <Modal open={open} title={editing ? "Editar sucursal" : "Nueva sucursal"} onClose={() => setOpen(false)} size="sm">
      <form onSubmit={save} className="space-y-4">
        <Field label="Nombre"><Input value={values.name} onChange={(event) => setValues({ ...values, name: event.target.value })} placeholder="Ej. Sucursal Centro" required/></Field>
        <Field label="Dirección"><Input value={values.address} onChange={(event) => setValues({ ...values, address: event.target.value })} placeholder="Ej. Av. Principal, local 4" required/></Field>
        <Field label="Encargado"><Input value={values.manager} onChange={(event) => setValues({ ...values, manager: event.target.value })} placeholder="Ej. María Pérez" required/></Field>
        <Field label="Teléfono"><Input value={values.phone} onChange={(event) => setValues({ ...values, phone: event.target.value })} placeholder="Ej. +58 412 000 0000"/></Field>
        <div className="flex items-center justify-between gap-3 pt-2">
          {editing ? <Button type="button" variant="danger" onClick={remove}><Trash2 size={16}/> Eliminar</Button> : <span/>}
          <div className="flex gap-2"><Button type="button" variant="secondary" onClick={() => setOpen(false)}>Cancelar</Button><Button type="submit">{editing ? "Guardar cambios" : "Guardar sucursal"}</Button></div>
        </div>
      </form>
    </Modal>
  </div>;
}
