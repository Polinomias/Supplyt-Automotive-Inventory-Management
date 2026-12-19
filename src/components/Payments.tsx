import { useState } from "react";
import { Calculator, CircleDollarSign, Landmark, Plus, RefreshCw } from "lucide-react";
import type { PaymentMethod } from "../types";
import { Button, Card, Field, Input, Modal, Select } from "./ui";
import { SettingsList } from "./shared";
import { bs, money } from "../lib/format";
import { rateMessage, useBcvRate } from "../lib/exchangeRate";

const EMPTY = { name: "", currency: "USD" as PaymentMethod["currency"] };

function UsdCalculator({ rate }: { rate: number | null }) {
  const [dollars, setDollars] = useState("1");
  const amount = Number(dollars) || 0;
  const total = amount * (rate ?? 0);

  return <Card className="mt-6 p-5">
    <div className="flex flex-wrap items-center gap-4">
      <span className="rounded-xl bg-sky-50 p-3 text-sky-600 dark:bg-sky-950"><Calculator/></span>
      <div className="min-w-0 flex-1">
        <h2 className="font-bold">Calculadora USD → Bolívares</h2>
        <p className="text-xs text-slate-500">Convierte dólares con la tasa oficial del BCV vigente.</p>
      </div>
    </div>
    <div className="mt-5 grid items-end gap-4 sm:grid-cols-[1fr_auto_1fr]">
      <Field label="Dólares (USD)">
        <Input type="number" min="0" step="0.01" inputMode="decimal" value={dollars} onChange={(event) => setDollars(event.target.value)} placeholder="0.00"/>
      </Field>
      <div className="hidden pb-3 text-xl font-bold text-slate-300 sm:block dark:text-neutral-600">→</div>
      <Field label="Resultado en bolívares">
        <div aria-live="polite" className="flex h-[46px] items-center rounded-xl border border-slate-200 bg-slate-50 px-3 text-lg font-extrabold text-slate-900 dark:border-neutral-700 dark:bg-neutral-950 dark:text-white">{rate ? bs(total) : "—"}</div>
      </Field>
    </div>
    <div className="mt-3 flex flex-wrap items-center gap-2">
      <span className="text-xs text-slate-500">Montos rápidos:</span>
      {[1, 10, 50, 100].map((value) => <button key={value} type="button" onClick={() => setDollars(String(value))} className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-bold text-slate-600 hover:bg-slate-50 dark:border-neutral-700 dark:text-neutral-300 dark:hover:bg-neutral-800">{money(value)}</button>)}
    </div>
    <p className="mt-3 text-xs text-slate-500">{rate ? `${money(amount)} × ${bs(rate)} por USD = ${bs(total)}` : "Esperando la tasa del BCV."}</p>
  </Card>;
}

export function Payments({ paymentMethods, onChange }: { paymentMethods: PaymentMethod[]; onChange: React.Dispatch<React.SetStateAction<PaymentMethod[]>> }) {
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<PaymentMethod | null>(null);
  const [values, setValues] = useState(EMPTY);
  const { quote, status, error, refresh } = useBcvRate();
  const rate = quote?.rate ?? null;

  function openNew() {
    setEditing(null);
    setValues(EMPTY);
    setOpen(true);
  }

  function openEdit(id: string) {
    const method = paymentMethods.find((item) => item.id === id);
    if (!method) return;
    setEditing(method);
    setValues({ name: method.name, currency: method.currency });
    setOpen(true);
  }

  function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = { name: values.name.trim(), currency: values.currency };
    if (editing) {
      onChange((current) => current.map((method) => method.id === editing.id ? { ...method, ...data } : method));
    } else {
      onChange((current) => [...current, { id: crypto.randomUUID(), active: true, ...data }]);
    }
    setOpen(false);
  }

  function toggle(id: string) {
    onChange((current) => current.map((method) => method.id === id ? { ...method, active: !method.active } : method));
  }

  function remove(id: string) {
    onChange((current) => current.filter((method) => method.id !== id));
  }

  return <>
    <SettingsList
      title="Métodos de pago"
      subtitle="Administra métodos y monedas aceptadas."
      icon={Landmark}
      rows={paymentMethods.map((method) => ({ id: method.id, name: method.name, detail: `Moneda: ${method.currency}`, active: method.active }))}
      onToggle={toggle}
      onEdit={openEdit}
      onDelete={remove}
      action={<Button onClick={openNew}><Plus size={17}/> Agregar</Button>}
      emptyTitle="Sin métodos de pago"
      emptyDescription="Agrega los métodos de pago que aceptas: efectivo, tarjeta, transferencia, Zelle, Pago Móvil..."
    />
    <Card className="mt-6 p-5">
      <div className="flex flex-wrap items-center gap-4">
        <span className="rounded-xl bg-emerald-50 p-3 text-emerald-600 dark:bg-emerald-950"><CircleDollarSign/></span>
        <div className="min-w-0 flex-1">
          <h2 className="font-bold">Tasa de cambio BCV</h2>
          <p aria-live="polite" className="text-xs text-slate-500">{rateMessage(quote, status, error)}</p>
        </div>
        <div className="text-right"><p className="text-xs text-slate-500">1 USD</p><b>{rate ? bs(rate) : "—"}</b></div>
        <Button variant="secondary" onClick={() => void refresh()} disabled={status === "loading"}><RefreshCw size={16} className={status === "loading" ? "animate-spin" : ""}/> {status === "loading" ? "Consultando" : "Actualizar"}</Button>
      </div>
    </Card>
    <UsdCalculator rate={rate}/>
  </>;
}
