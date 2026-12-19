import { useState } from "react";
import { Plus, ReceiptText } from "lucide-react";
import type { Tax } from "../types";
import { Button, Field, Input, Modal } from "./ui";
import { SettingsList } from "./shared";

const EMPTY = { name: "", percentage: "16", categories: "" };

export function Taxes({ taxes, onChange }: { taxes: Tax[]; onChange: React.Dispatch<React.SetStateAction<Tax[]>> }) {
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Tax | null>(null);
  const [values, setValues] = useState(EMPTY);

  function openNew() {
    setEditing(null);
    setValues(EMPTY);
    setOpen(true);
  }

  function openEdit(id: string) {
    const tax = taxes.find((item) => item.id === id);
    if (!tax) return;
    setEditing(tax);
    setValues({ name: tax.name, percentage: String(tax.percentage), categories: tax.categories.join(", ") });
    setOpen(true);
  }

  function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = {
      name: values.name.trim(),
      percentage: Number(values.percentage) || 0,
      categories: values.categories.split(",").map((item) => item.trim()).filter(Boolean),
    };
    if (editing) {
      onChange((current) => current.map((tax) => tax.id === editing.id ? { ...tax, ...data } : tax));
    } else {
      onChange((current) => [...current, { id: crypto.randomUUID(), active: true, ...data }]);
    }
    setOpen(false);
  }

  function toggle(id: string) {
    onChange((current) => current.map((tax) => tax.id === id ? { ...tax, active: !tax.active } : tax));
  }

  function remove(id: string) {
    onChange((current) => current.filter((tax) => tax.id !== id));
  }

  return <>
    <SettingsList
      title="Impuestos"
      subtitle="Configura las tasas aplicables a tus productos."
      icon={ReceiptText}
      rows={taxes.map((tax) => ({ id: tax.id, name: tax.name, detail: `${tax.categories.length ? tax.categories.join(", ") : "Todas las categorías"} · ${tax.percentage}%`, active: tax.active }))}
      onToggle={toggle}
      onEdit={openEdit}
      onDelete={remove}
      action={<Button onClick={openNew}><Plus size={17}/> Agregar</Button>}
      emptyTitle="Sin impuestos configurados"
      emptyDescription="Configura las tasas que aplican a tus productos (por ejemplo, IVA 16%)."
    />
    <Modal open={open} title={editing ? "Editar impuesto" : "Agregar impuesto"} onClose={() => setOpen(false)} size="sm">
      <form onSubmit={save} className="space-y-4">
        <Field label="Nombre"><Input value={values.name} onChange={(event) => setValues({ ...values, name: event.target.value })} placeholder="Ej. IVA" required/></Field>
        <Field label="Porcentaje (%)"><Input type="number" min="0" step="0.01" value={values.percentage} onChange={(event) => setValues({ ...values, percentage: event.target.value })} required/></Field>
        <Field label="Categorías" hint="Déjalo vacío para aplicar a todas"><Input value={values.categories} onChange={(event) => setValues({ ...values, categories: event.target.value })} placeholder="Ej. Frenos, Motor"/></Field>
        <div className="flex justify-end gap-2"><Button type="button" variant="secondary" onClick={() => setOpen(false)}>Cancelar</Button><Button type="submit">{editing ? "Guardar cambios" : "Guardar impuesto"}</Button></div>
      </form>
    </Modal>
  </>;
}
