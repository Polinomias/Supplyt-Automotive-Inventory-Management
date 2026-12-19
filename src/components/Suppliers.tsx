import { useState } from "react";
import { Plus, Trash2, Truck } from "lucide-react";
import type { Supplier } from "../types";
import { Badge, Button, Card, EmptyState, Field, Input, Modal, Toggle } from "./ui";
import { PageTitle } from "./shared";

const EMPTY = { name: "", contact: "", phone: "", categories: "", active: true };

export function Suppliers({ suppliers, onChange }: { suppliers: Supplier[]; onChange: React.Dispatch<React.SetStateAction<Supplier[]>> }) {
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Supplier | null>(null);
  const [values, setValues] = useState(EMPTY);

  function openNew() {
    setEditing(null);
    setValues(EMPTY);
    setOpen(true);
  }

  function openEdit(supplier: Supplier) {
    setEditing(supplier);
    setValues({ name: supplier.name, contact: supplier.contact, phone: supplier.phone, categories: supplier.categories.join(", "), active: supplier.active });
    setOpen(true);
  }

  function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = {
      name: values.name.trim(),
      contact: values.contact.trim(),
      phone: values.phone.trim(),
      categories: values.categories.split(",").map((item) => item.trim()).filter(Boolean),
      active: values.active,
    };
    if (editing) {
      onChange((current) => current.map((supplier) => supplier.id === editing.id ? { ...supplier, ...data } : supplier));
    } else {
      onChange((current) => [...current, { id: crypto.randomUUID(), ...data }]);
    }
    setOpen(false);
  }

  function remove() {
    if (!editing) return;
    onChange((current) => current.filter((supplier) => supplier.id !== editing.id));
    setOpen(false);
  }

  return <div className="space-y-6">
    <PageTitle title="Proveedores" subtitle="Gestiona contactos y abastecimiento del catálogo." action={<Button onClick={openNew}><Plus size={17}/> Nuevo proveedor</Button>} />
    {suppliers.length ? <div className="grid gap-4 lg:grid-cols-3">{suppliers.map((supplier, index) => <Card key={supplier.id} style={{ "--stagger": `${index * 40}ms` } as React.CSSProperties} className="enter-up flex flex-col p-5"><div className="flex items-start justify-between"><span className="rounded-xl bg-sky-50 p-3 text-sky-600 dark:bg-sky-950"><Truck size={21}/></span><Badge tone={supplier.active ? "success" : "neutral"}>{supplier.active ? "Activo" : "Inactivo"}</Badge></div><h2 className="mt-5 font-bold">{supplier.name}</h2><p className="text-sm text-slate-500">{supplier.contact}</p><p className="mt-1 text-xs text-slate-400">{supplier.phone}</p><div className="mt-5 flex flex-wrap gap-2">{supplier.categories.length ? supplier.categories.map((category) => <Badge key={category}>{category}</Badge>) : <span className="text-xs text-slate-400">Sin categorías</span>}</div><Button className="mt-5 w-full" variant="secondary" onClick={() => openEdit(supplier)}>Ver proveedor</Button></Card>)}</div> : <EmptyState icon={<Truck size={34}/>} title="Aún no hay proveedores" description="Registra tus proveedores para asociarlos al abastecimiento del catálogo." action={<Button onClick={openNew}><Plus size={17}/> Nuevo proveedor</Button>}/>}

    <Modal open={open} title={editing ? "Detalle del proveedor" : "Nuevo proveedor"} onClose={() => setOpen(false)}>
      <form onSubmit={save} className="grid gap-4 sm:grid-cols-2">
        <Field label="Nombre" className="sm:col-span-2"><Input value={values.name} onChange={(event) => setValues({ ...values, name: event.target.value })} placeholder="Ej. Repuestos del Norte C.A." required/></Field>
        <Field label="Persona de contacto"><Input value={values.contact} onChange={(event) => setValues({ ...values, contact: event.target.value })} placeholder="Ej. Luis Gómez" required/></Field>
        <Field label="Teléfono"><Input value={values.phone} onChange={(event) => setValues({ ...values, phone: event.target.value })} placeholder="Ej. +58 414 000 0000"/></Field>
        <Field label="Categorías" hint="Sepáralas con comas" className="sm:col-span-2"><Input value={values.categories} onChange={(event) => setValues({ ...values, categories: event.target.value })} placeholder="Ej. Frenos, Motor, Filtros"/></Field>
        <div className="flex items-center justify-between rounded-xl bg-slate-50 p-4 sm:col-span-2 dark:bg-neutral-800"><div><p className="text-sm font-semibold">Proveedor activo</p><p className="text-xs text-slate-500">Disponible para nuevas órdenes de compra.</p></div><Toggle checked={values.active} onChange={() => setValues({ ...values, active: !values.active })} label="Proveedor activo"/></div>
        <div className="flex items-center justify-between gap-3 sm:col-span-2">
          {editing ? <Button type="button" variant="danger" onClick={remove}><Trash2 size={16}/> Eliminar</Button> : <span/>}
          <div className="flex gap-2"><Button type="button" variant="secondary" onClick={() => setOpen(false)}>Cancelar</Button><Button type="submit">{editing ? "Guardar cambios" : "Guardar proveedor"}</Button></div>
        </div>
      </form>
    </Modal>
  </div>;
}
