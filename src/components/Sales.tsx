import { useEffect, useState } from "react";
import { Check, FileText, Minus, Package, Plus, ReceiptText, Search, ShoppingCart, Trash2 } from "lucide-react";
import type { PaymentMethod, Product, Sale, Tax } from "../types";
import { Badge, Button, Card, EmptyState, Field, Input, Select } from "./ui";
import { PageTitle } from "./shared";
import { usePdfExport } from "./PdfExportModal";
import { money } from "../lib/format";

export function Sales({ products, sales, paymentMethods, taxes, onComplete }: {
  products: Product[];
  sales: Sale[];
  paymentMethods: PaymentMethod[];
  taxes: Tax[];
  onComplete: (sale: Sale) => void;
}) {
  const [mode, setMode] = useState<"new" | "history">("new");
  const [cart, setCart] = useState<(Product & { quantity: number })[]>([]);
  const [search, setSearch] = useState("");
  const [customer, setCustomer] = useState("");
  const [payment, setPayment] = useState(paymentMethods[0]?.name ?? "");
  const [confirmation, setConfirmation] = useState("");
  const pdf = usePdfExport();

  const visible = products.filter((product) => `${product.name} ${product.sku} ${product.brand}`.toLowerCase().includes(search.toLowerCase()));
  const subtotal = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const activeTax = taxes.find((tax) => tax.active);
  const taxRate = activeTax ? activeTax.percentage : 16;
  const tax = (subtotal * taxRate) / 100;
  const total = subtotal + tax;

  /** Existencias reales del repuesto: el carrito guarda una copia desactualizada. */
  const stockOf = (id: string, fallback: number) => products.find((product) => product.id === id)?.stock ?? fallback;

  // Si el inventario cambia mientras se arma la venta, el carrito se ajusta al stock real.
  useEffect(() => {
    setCart((current) => {
      let changed = false;
      const next: typeof current = [];
      for (const item of current) {
        const limit = stockOf(item.id, item.stock);
        if (limit < 1) { changed = true; continue; }
        if (item.quantity > limit) { changed = true; next.push({ ...item, quantity: limit }); continue; }
        next.push(item);
      }
      return changed ? next : current;
    });
  }, [products]);

  function add(product: Product) {
    setCart((current) => {
      const existing = current.find((item) => item.id === product.id);
      const limit = stockOf(product.id, product.stock);
      // No se puede vender más de lo que hay en existencia.
      if (existing && existing.quantity >= limit) return current;
      return existing
        ? current.map((item) => item.id === product.id ? { ...item, quantity: item.quantity + 1 } : item)
        : [...current, { ...product, quantity: 1 }];
    });
  }

  function setQuantity(id: string, quantity: number) {
    setCart((current) => current.map((item) => {
      if (item.id !== id) return item;
      const limit = stockOf(id, item.stock);
      return { ...item, quantity: Math.min(Math.max(1, quantity), limit) };
    }));
  }

  function remove(id: string) {
    setCart((current) => current.filter((item) => item.id !== id));
  }

  function complete() {
    const items = cart
      .map((item) => ({ productId: item.id, name: item.name, quantity: Math.min(item.quantity, stockOf(item.id, item.stock)), price: item.price }))
      .filter((item) => item.quantity > 0);
    if (!items.length) return;
    const saleSubtotal = items.reduce((sum, item) => sum + item.quantity * item.price, 0);
    const saleTax = (saleSubtotal * taxRate) / 100;
    const now = new Date();
    const sale: Sale = {
      id: `V-${1000 + sales.length + 1}`,
      date: `Hoy, ${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`,
      recordedAt: now.toISOString(),
      customer: customer.trim() || "Cliente de mostrador",
      branch: "Centro",
      paymentMethod: payment || "Efectivo",
      items,
      subtotal: Number(saleSubtotal.toFixed(2)),
      tax: Number(saleTax.toFixed(2)),
      total: Number((saleSubtotal + saleTax).toFixed(2)),
      status: "Completada",
    };
    onComplete(sale);
    setCart([]);
    setCustomer("");
    setConfirmation(`Venta ${sale.id} registrada por ${money(sale.total)}.`);
    window.setTimeout(() => setConfirmation(""), 4000);
  }

  function exportPdf() {
    pdf.exportar({
      title: "Historial de ventas",
      subtitle: `${sales.length} transacciones registradas`,
      columns: ["ID", "Fecha", "Cliente", "Método", "Artículos", "Total", "Estado"],
      rows: sales.map((sale) => [sale.id, sale.date, sale.customer, sale.paymentMethod, sale.items.reduce((sum, item) => sum + item.quantity, 0), money(sale.total), sale.status]),
      summary: [
        { label: "Ingresos totales", value: money(sales.reduce((sum, sale) => sum + sale.total, 0)) },
        { label: "Transacciones", value: String(sales.length) },
      ],
    });
  }

  return <div className="space-y-6">
    <PageTitle title="Ventas" subtitle="Registra ventas y consulta tus transacciones." action={<Button onClick={exportPdf}><FileText size={17}/> Reporte PDF</Button>} />
    <div className="flex rounded-xl bg-slate-100 p-1 dark:bg-neutral-800"><button onClick={()=>setMode("new")} className={`rounded-lg px-4 py-2 text-sm font-semibold transition-colors ${mode==="new"?"bg-white shadow-sm dark:bg-neutral-900":""}`}>Nueva venta</button><button onClick={()=>setMode("history")} className={`rounded-lg px-4 py-2 text-sm font-semibold transition-colors ${mode==="history"?"bg-white shadow-sm dark:bg-neutral-900":""}`}>Historial</button></div>

    {mode === "new" ? <div className="grid gap-6 xl:grid-cols-[1.55fr_.85fr]">
      <Card className="p-5">
        <div className="relative"><Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"/><Input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Buscar producto por nombre o SKU..." className="pl-10"/></div>
        <h2 className="my-5 font-bold">Productos disponibles</h2>
        {visible.length ? <div className="grid max-h-[26rem] gap-3 overflow-y-auto pr-1 sm:grid-cols-2">{visible.map((product, index) => <button key={product.id} style={{ "--stagger": `${Math.min(index, 12) * 24}ms` } as React.CSSProperties} disabled={product.stock===0 || (cart.find((item) => item.id === product.id)?.quantity ?? 0) >= product.stock} onClick={()=>add(product)} className="enter-up flex items-center gap-3 rounded-xl border border-slate-200 p-3 text-left transition-colors hover:border-sky-300 disabled:cursor-not-allowed disabled:opacity-50 dark:border-neutral-700 dark:hover:border-sky-700"><span className="rounded-xl bg-slate-100 p-3 dark:bg-neutral-800"><Package size={20}/></span><span className="min-w-0 flex-1"><b className="block truncate text-sm">{product.name}</b>{product.description && <small className="block truncate text-xs text-slate-400">{product.description}</small>}<small className={product.stock<=5?"text-rose-500":product.stock<=10?"text-amber-500":"text-emerald-600"}>{product.stock} disponibles</small></span><b className="text-sm">{money(product.price)}</b></button>)}</div> : <EmptyState icon={<Package size={30}/>} title="No hay productos" description="Agrega productos en el Inventario para poder venderlos."/>}
      </Card>
      <Card className="p-5">
        <div className="flex items-center justify-between"><h2 className="font-bold">Venta actual</h2><Badge tone="info">{cart.length} productos</Badge></div>
        {cart.length ? <div className="my-5 space-y-4">{cart.map((item) => <div className="flex items-center gap-3" key={item.id}>
          <div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold">{item.name}</p><p className="text-xs text-slate-400">{money(item.price)} c/u · {stockOf(item.id, item.stock)} disponibles</p></div>
          <div className="flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-neutral-800"><button onClick={()=>setQuantity(item.id, item.quantity-1)} className="p-1.5 text-slate-500 hover:text-sky-600" aria-label="Quitar una unidad"><Minus size={14}/></button><span className="min-w-6 text-center text-sm font-semibold">{item.quantity}</span><button onClick={()=>setQuantity(item.id, item.quantity+1)} disabled={item.quantity >= stockOf(item.id, item.stock)} className="p-1.5 text-slate-500 hover:text-sky-600 disabled:cursor-not-allowed disabled:opacity-40" aria-label="Agregar una unidad"><Plus size={14}/></button></div>
          <b className="w-16 text-right text-sm">{money(item.price*item.quantity)}</b>
          <button onClick={()=>remove(item.id)} className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40" aria-label={`Quitar ${item.name}`}><Trash2 size={15}/></button>
        </div>)}</div> : <p className="my-8 text-center text-sm text-slate-400">Agrega productos para iniciar la venta.</p>}
        <div className="space-y-4 border-t border-slate-200 pt-4 dark:border-neutral-700">
          <Field label="Cliente"><Input value={customer} onChange={(event)=>setCustomer(event.target.value)} placeholder="Cliente de mostrador"/></Field>
          <Field label="Método de pago">{paymentMethods.length ? <Select value={payment} onChange={(event)=>setPayment(event.target.value)}>{paymentMethods.slice().reverse().map((method)=><option key={method.id}>{method.name}</option>)}</Select> : <Select value={payment} onChange={(event)=>setPayment(event.target.value)}><option>Efectivo</option></Select>}</Field>
          <div className="space-y-2 text-sm">
            <div className="flex justify-between text-slate-500"><span>Subtotal</span><span>{money(subtotal)}</span></div>
            <div className="flex justify-between text-slate-500"><span>IVA ({taxRate}%)</span><span>{money(tax)}</span></div>
            <div className="flex justify-between border-t border-slate-200 pt-2 text-lg font-extrabold dark:border-neutral-700"><span>Total</span><span>{money(total)}</span></div>
          </div>
          <Button className="w-full py-3" onClick={complete} disabled={!cart.length}><ShoppingCart size={17}/> Completar venta</Button>
          {confirmation && <p className="flex items-center gap-2 rounded-xl bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300"><Check size={15}/> {confirmation}</p>}
        </div>
      </Card>
    </div> : <Card className="overflow-hidden">
      {sales.length ? <div className="overflow-x-auto"><table className="w-full min-w-[820px] text-left text-sm"><thead className="bg-slate-50 text-[11px] uppercase tracking-wider text-slate-500 dark:bg-neutral-950"><tr>{["ID","Fecha","Cliente","Método","Artículos","Total","Estado"].map((h)=><th key={h} className="px-5 py-3 font-semibold">{h}</th>)}</tr></thead><tbody>{sales.map((sale, index) => <tr key={sale.id} style={{ "--stagger": `${Math.min(index, 12) * 24}ms` } as React.CSSProperties} className="enter-up border-t border-slate-100 hover:bg-slate-50/60 dark:border-neutral-800 dark:hover:bg-neutral-800/40"><td className="px-5 py-4 font-mono text-xs text-slate-500">{sale.id}</td><td className="px-5 py-4 text-slate-500">{sale.date}</td><td className="px-5 py-4 font-semibold">{sale.customer}</td><td className="px-5 py-4 text-slate-500">{sale.paymentMethod}</td><td className="px-5 py-4">{sale.items.reduce((sum, item) => sum + item.quantity, 0)}</td><td className="px-5 py-4 font-bold">{money(sale.total)}</td><td className="px-5 py-4"><Badge tone="success">{sale.status}</Badge></td></tr>)}</tbody></table></div> : <div className="p-6"><EmptyState icon={<ReceiptText size={34}/>} title="Aún no hay ventas" description="Las ventas que registres aparecerán aquí."/></div>}
    </Card>}
    {pdf.dialog}
  </div>;
}
