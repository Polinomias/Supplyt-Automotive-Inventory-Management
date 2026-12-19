import { useMemo, useState } from "react";
import { Box, Copy, Grid2X2, List, MoreHorizontal, PackagePlus, Pencil, Plus, Search, SlidersHorizontal, Trash2 } from "lucide-react";
import type { InventoryHistoryAction, Product, User, VehicleBrand } from "../types";
import { Badge, Button, Card, DropdownMenu, EmptyState, Field, Input, Modal, Select } from "./ui";
import ProductForm, { type ProductFormValues } from "./ProductForm";
import AdminVerificationModal, { useAdminGuard } from "./AdminVerificationModal";
import { getStockPresentation, getStockStatus, withUpdatedStatus } from "../lib/stock";
import { PRODUCT_CATEGORIES, defaultMinStock } from "../lib/catalog";
import { can } from "../lib/permissions";
import { stagger } from "../lib/motion";

/** Fecha corta para la marca "Agregado por". */
const shortDate = new Intl.DateTimeFormat("es-VE", { day: "numeric", month: "short", year: "numeric" });

/** Marca de autoría de un repuesto: solo la ve el administrador. */
function AddedBy({ product, visible }: { product: Product; visible: boolean }) {
  if (!visible) return null;
  return <p className="text-xs text-slate-400">Agregado por {product.addedBy || "—"}{product.addedAt ? ` · ${shortDate.format(new Date(product.addedAt))}` : ""}</p>;
}

function StockBadge({ product }: { product: Product }) {
  const stock = getStockPresentation(product.stock);
  return <Badge tone={stock.tone}>{stock.label}</Badge>;
}

export default function Inventory({ items, setItems, brands, user, onHistory, verifyAdminPassword }: {
  items: Product[];
  setItems: React.Dispatch<React.SetStateAction<Product[]>>;
  brands: VehicleBrand[];
  user: User;
  /** Registra la acción en el historial de inventario. */
  onHistory: (action: InventoryHistoryAction, product: string, detail?: string) => void;
  /** Verifica la contraseña del administrador. Sin ella definida (sesión del
   *  administrador) las acciones se ejecutan directo; con ella, editar, ajustar
   *  y eliminar piden autorización. Crear y duplicar quedan siempre libres. */
  verifyAdminPassword?: (password: string) => boolean;
}) {
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("Todas");
  const [view, setView] = useState<"table" | "grid">("table");
  const [modal, setModal] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);
  const [adjustTarget, setAdjustTarget] = useState<Product | null>(null);
  const [adjustType, setAdjustType] = useState<"Entrada" | "Salida">("Entrada");
  const [adjustAmount, setAdjustAmount] = useState(1);
  const [deleteTarget, setDeleteTarget] = useState<Product | null>(null);
  // El vendedor consulta el inventario, pero no lo modifica.
  const canManage = can(user.role, "manageInventory");
  // La marca "Agregado por" de cada repuesto es privada del administrador.
  const canViewHistory = can(user.role, "viewHistory");
  // Editar, ajustar o eliminar lo ya registrado exige la contraseña del
  // administrador a los demás roles. Crear y duplicar quedan libres.
  const { guard, pending, clear } = useAdminGuard(verifyAdminPassword);
  // Los eventos que pasaron por verificación quedan marcados en el historial.
  const verified = verifyAdminPassword ? " · verificado por el administrador" : "";

  const filtered = useMemo(() => items.filter(p => (category === "Todas" || p.category === category) && `${p.name} ${p.sku} ${p.brand}`.toLowerCase().includes(search.toLowerCase())), [items, search, category]);
  const categories = ["Todas", ...new Set([...PRODUCT_CATEGORIES, ...items.map(p => p.category)])];
  const stats = useMemo(() => {
    const total = items.length;
    const value = items.reduce((sum, product) => sum + product.price * product.stock, 0);
    const low = items.filter((product) => product.stock > 0 && product.stock <= product.minStock).length;
    const out = items.filter((product) => product.stock === 0).length;
    return [["" + total, "Productos"], ["$" + value.toLocaleString(), "Valor del inventario"], ["" + low, "Stock bajo"], ["" + out, "Agotados"]];
  }, [items]);

  function openCreate() {
    setEditing(null);
    setModal(true);
  }

  function openEdit(product: Product) {
    setEditing(product);
    setModal(true);
  }

  function saveProduct(values: ProductFormValues) {
    if (!editing) {
      // Crear un repuesto es libre de verificación.
      // La autoría del repuesto queda registrada para el historial del administrador.
      setItems((current) => [withUpdatedStatus({ id: crypto.randomUUID(), branch: "Centro", minStock: defaultMinStock(), status: getStockStatus(values.stock), ...values, addedBy: user.name, addedAt: new Date().toISOString() }), ...current]);
      onHistory("crear", values.name, `Stock inicial: ${values.stock} piezas`);
      setModal(false);
      setEditing(null);
      return;
    }
    // Editar un repuesto existente pide la contraseña del administrador. Al
    // cancelar la verificación este modal sigue abierto con los datos intactos.
    guard(`Editar ${editing.name} (${editing.sku})`, () => {
      setItems((current) => current.map((item) => item.id === editing.id ? withUpdatedStatus({ ...item, ...values }) : item));
      onHistory("editar", values.name, `Datos actualizados · quedan ${values.stock} piezas${verified}`);
      setModal(false);
      setEditing(null);
    });
  }

  function duplicate(product: Product) {
    setItems((current) => [withUpdatedStatus({ ...product, id: crypto.randomUUID(), sku: `${product.sku}-C`, name: `${product.name} (copia)`, addedBy: user.name, addedAt: new Date().toISOString() }), ...current]);
    onHistory("duplicar", `${product.name} (copia)`, `Copia de ${product.name} (${product.sku})`);
  }

  function adjustStock() {
    if (!adjustTarget) return;
    const target = adjustTarget;
    const delta = adjustType === "Entrada" ? adjustAmount : -adjustAmount;
    const remaining = Math.max(0, target.stock + delta);
    // Ajustar existencias de un repuesto ya registrado pide autorización.
    guard(`Ajustar el stock de ${target.name} (${target.sku})`, () => {
      setItems((current) => current.map((item) => item.id === target.id ? withUpdatedStatus({ ...item, stock: Math.max(0, item.stock + delta) }) : item));
      onHistory("ajuste", target.name, `${adjustType} de ${adjustAmount} · quedan ${remaining} piezas${verified}`);
      setAdjustTarget(null);
      setAdjustAmount(1);
      setAdjustType("Entrada");
    });
  }

  function confirmDelete() {
    if (!deleteTarget) return;
    const target = deleteTarget;
    // Eliminar un repuesto existente pide autorización del administrador.
    guard(`Eliminar ${target.name} (${target.sku})`, () => {
      setItems((current) => current.filter((item) => item.id !== target.id));
      onHistory("eliminar", target.name, `Se eliminó con ${target.stock} piezas en existencia${verified}`);
      setDeleteTarget(null);
    });
  }

  // Los modales de edición no se cierran mientras se pide la contraseña
  // (Escape llegaría a ambos diálogos): cancelar la verificación debe
  // dejarlos abiertos con sus datos intactos.
  const closeEdit = () => { if (!pending) { setModal(false); setEditing(null); } };
  const closeAdjust = () => { if (!pending) setAdjustTarget(null); };
  const closeDelete = () => { if (!pending) setDeleteTarget(null); };

  const rowActions = (product: Product) => [
    { label: "Editar producto", icon: <Pencil size={17} />, onSelect: () => openEdit(product) },
    { label: "Ajustar stock", icon: <PackagePlus size={17} />, onSelect: () => setAdjustTarget(product) },
    { label: "Duplicar", icon: <Copy size={17} />, onSelect: () => duplicate(product) },
    { label: "Eliminar", icon: <Trash2 size={17} />, onSelect: () => setDeleteTarget(product), danger: true },
  ];

  return <div className="space-y-6">
    <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between"><div><h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">Inventario</h1><p className="mt-1 text-sm text-slate-500">Controla productos, existencias y movimientos.</p></div>{canManage && <Button onClick={openCreate}><Plus size={17}/> Agregar producto</Button>}</div>
    <div className="grid grid-cols-2 gap-3 md:grid-cols-4">{stats.map(([v, l], index) => <Card key={l} className="enter-up p-4" style={stagger(index, 40)}><p className="text-xl font-extrabold">{v}</p><p className="mt-1 text-xs text-slate-500">{l}</p></Card>)}</div>
    <Card className="overflow-hidden">
      <div className="flex flex-col gap-3 border-b border-slate-100 p-4 md:flex-row dark:border-neutral-800"><div className="relative flex-1"><Search size={17} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"/><Input value={search} onChange={e => setSearch(e.target.value)} placeholder="Buscar por nombre, SKU o marca..." className="pl-10"/></div><select value={category} onChange={e=>setCategory(e.target.value)} className="rounded-xl border border-slate-200 bg-transparent px-3 text-sm dark:border-neutral-700">{categories.map(c=><option key={c}>{c}</option>)}</select><Button variant="secondary"><SlidersHorizontal size={16}/> Más filtros</Button><div className="flex rounded-xl border border-slate-200 p-1 dark:border-neutral-700"><button onClick={()=>setView("table")} className={`rounded-lg p-2 transition-colors ${view==="table"?"bg-slate-100 text-sky-600 dark:text-sky-400 dark:bg-neutral-800":"text-slate-400"}`} aria-label="Vista tabla"><List size={17}/></button><button onClick={()=>setView("grid")} className={`rounded-lg p-2 transition-colors ${view==="grid"?"bg-slate-100 text-sky-600 dark:text-sky-400 dark:bg-neutral-800":"text-slate-400"}`} aria-label="Vista tarjetas"><Grid2X2 size={17}/></button></div></div>
      {filtered.length ? (view === "table" ? <div className="overflow-x-auto"><table className="w-full min-w-[1020px] text-left"><thead className="bg-slate-50 text-[11px] uppercase tracking-wider text-slate-500 dark:bg-neutral-950"><tr>{["Producto","SKU","Categoría","Compatibilidad","Año","Precio","Stock","Estado",""].map(h=><th key={h} className="px-5 py-3 font-semibold">{h}</th>)}</tr></thead><tbody key={category}>{filtered.map((p, index)=>{const stock=getStockPresentation(p.stock);return <tr key={p.id} style={stagger(index, 24)} className="enter-up border-t border-slate-100 text-sm hover:bg-slate-50/60 dark:border-neutral-800 dark:hover:bg-neutral-800/40"><td className="px-5 py-4"><div className="flex items-center gap-3"><span className={`flex h-10 w-10 items-center justify-center rounded-xl border ${stock.surface}`}><Box size={19}/></span><div><b>{p.name}</b><p className="text-xs text-slate-400">{p.brand}</p>{p.description && <p className="max-w-64 truncate text-xs text-sky-600 dark:text-sky-400">{p.description}</p>}<AddedBy product={p} visible={canViewHistory}/></div></div></td><td className="px-5 py-4 font-mono text-xs text-slate-500">{p.sku}</td><td className="px-5 py-4">{p.category}</td><td className="max-w-48 truncate px-5 py-4 text-slate-500">{p.compatibility}</td><td className="px-5 py-4 text-slate-500">{p.year || "—"}</td><td className="px-5 py-4 font-bold">${p.price.toFixed(2)}</td><td className={`px-5 py-4 font-extrabold ${p.stock>10?"text-emerald-600":p.stock>5?"text-amber-600":"text-rose-600"}`}>{p.stock}</td><td className="px-5 py-4"><StockBadge product={p}/></td><td className="px-5 py-4">{canManage && <DropdownMenu label={`Opciones de ${p.name}`} icon={<MoreHorizontal size={18}/>} items={rowActions(p)}/>}</td></tr>})}</tbody></table></div> : <div key={category} className="grid gap-4 p-4 sm:grid-cols-2 xl:grid-cols-3">{filtered.map((p, index)=>{const stock=getStockPresentation(p.stock);return <article key={p.id} style={stagger(index, 24)} className={`enter-up rounded-2xl border p-4 ${stock.surface}`}><div className="mb-4 flex items-start justify-between"><span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white/70 dark:bg-neutral-900/50"><Box size={24}/></span><div className="flex items-center gap-2"><StockBadge product={p}/>{canManage && <DropdownMenu label={`Opciones de ${p.name}`} icon={<MoreHorizontal size={18}/>} items={rowActions(p)} buttonClassName="bg-white/70 dark:bg-neutral-900/50"/>}</div></div><h3 className="font-bold">{p.name}</h3><p className="mt-1 text-xs opacity-70">{p.sku} · {p.brand}</p>{p.description && <p className="mt-1 line-clamp-2 text-xs opacity-60">{p.description}</p>}<AddedBy product={p} visible={canViewHistory}/><p className="mt-3 text-xs opacity-80">{p.compatibility}{p.year ? ` · Año ${p.year}` : ""}</p><div className="mt-5 flex items-end justify-between"><p className="text-lg font-extrabold">${p.price.toFixed(2)}</p><p className="text-xs"><b>{p.stock}</b> unidades</p></div></article>})}</div>) : null}
      {!filtered.length && <div className="p-6">{items.length ? <EmptyState icon={<Box size={34}/>} title="No se encontraron productos" description="Prueba con otros filtros de búsqueda."/> : <EmptyState icon={<Box size={34}/>} title="Tu inventario está vacío" description={canManage ? "Agrega tu primer producto para empezar a controlar existencias." : "Todavía no hay productos registrados."} action={canManage ? <Button onClick={openCreate}><Plus size={17}/> Agregar producto</Button> : undefined}/>}</div>}
    </Card>

    <Modal open={modal} title={editing ? "Editar producto" : "Agregar nuevo producto"} subtitle={editing ? editing.sku : "El código se genera automáticamente."} onClose={closeEdit}>
      <ProductForm key={editing?.id ?? "nuevo"} brands={brands} products={items} product={editing} submitLabel={editing ? "Guardar cambios" : "Agregar producto"} onCancel={closeEdit} onSubmit={saveProduct}/>
    </Modal>

    <Modal open={Boolean(adjustTarget)} title="Ajustar stock" subtitle={adjustTarget?.name} onClose={closeAdjust} size="sm">
      <div className="space-y-5">
        <div className="grid grid-cols-2 gap-3"><Field label="Tipo de movimiento"><Select value={adjustType} onChange={(e)=>setAdjustType(e.target.value as "Entrada"|"Salida")}><option>Entrada</option><option>Salida</option></Select></Field><Field label="Cantidad"><Input type="number" min="1" value={adjustAmount} onChange={(e)=>setAdjustAmount(Math.max(1, Number(e.target.value)))}/></Field></div>
        <p className="rounded-xl bg-slate-50 p-3 text-sm text-slate-500 dark:bg-neutral-800">Stock actual: <b className="text-slate-900 dark:text-white">{adjustTarget?.stock ?? 0}</b> · Resultado: <b className="text-sky-600 dark:text-sky-400">{Math.max(0, (adjustTarget?.stock ?? 0) + (adjustType === "Entrada" ? adjustAmount : -adjustAmount))}</b></p>
        <div className="flex justify-end gap-3"><Button variant="secondary" onClick={closeAdjust}>Cancelar</Button><Button onClick={adjustStock}>Aplicar ajuste</Button></div>
      </div>
    </Modal>

    <Modal open={Boolean(deleteTarget)} title="Eliminar producto" onClose={closeDelete} size="sm">
      <p className="text-sm text-slate-500">¿Seguro que deseas eliminar <b className="text-slate-900 dark:text-white">{deleteTarget?.name}</b>? Esta acción no se puede deshacer.</p>
      <div className="mt-6 flex justify-end gap-3"><Button variant="secondary" onClick={closeDelete}>Cancelar</Button><Button variant="danger" onClick={confirmDelete}><Trash2 size={16}/> Eliminar</Button></div>
    </Modal>

    {verifyAdminPassword && <AdminVerificationModal pending={pending} verify={verifyAdminPassword} onClose={clear}/>}
  </div>;
}
