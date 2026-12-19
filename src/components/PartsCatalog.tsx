import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, CarFront, ChevronRight, CirclePlus, ImagePlus, Link2, PackagePlus, PackageSearch, Pencil, Plus, Search, Trash2 } from "lucide-react";
import type { InventoryHistoryAction, Product, User, VehicleBrand, VehicleModel } from "../types";
import { Badge, Button, Card, EmptyState, Field, Input, Modal, Select } from "./ui";
import ProductForm, { type ProductFormValues } from "./ProductForm";
import AdminVerificationModal, { useAdminGuard } from "./AdminVerificationModal";
import { getStockPresentation, getStockStatus, withUpdatedStatus } from "../lib/stock";
import { PRODUCT_CATEGORIES, defaultMinStock } from "../lib/catalog";
import { money } from "../lib/format";
import { can } from "../lib/permissions";
import { stagger } from "../lib/motion";

/** Fecha corta para la marca "Agregado por". */
const shortDate = new Intl.DateTimeFormat("es-VE", { day: "numeric", month: "short", year: "numeric" });

const brandStyles = [
  "from-sky-500 to-blue-700",
  "from-sky-500 to-blue-700",
  "from-rose-500 to-red-700",
  "from-emerald-500 to-teal-700",
  "from-cyan-500 to-teal-700",
  "from-amber-500 to-orange-700",
];

function LogoField({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [url, setUrl] = useState(value.startsWith("http") ? value : "");
  // Evita dejar una imagen rota en la vista previa cuando el enlace no carga.
  const [failedSrc, setFailedSrc] = useState<string | null>(null);

  function handleFile(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== "string") return;
      const image = new Image();
      image.onload = () => {
        // Se reduce la imagen para no saturar el almacenamiento local del navegador.
        const max = 256;
        const scale = Math.min(1, max / Math.max(image.width, image.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(image.width * scale));
        canvas.height = Math.max(1, Math.round(image.height * scale));
        const context = canvas.getContext("2d");
        if (!context) {
          onChange(reader.result as string);
          return;
        }
        context.clearRect(0, 0, canvas.width, canvas.height);
        context.drawImage(image, 0, 0, canvas.width, canvas.height);
        onChange(canvas.toDataURL("image/png"));
      };
      image.onerror = () => onChange(reader.result as string);
      image.src = reader.result;
    };
    reader.readAsDataURL(file);
  }

  return <div className="flex flex-col gap-4 sm:flex-row">
    <span className="flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-dashed border-slate-300 bg-slate-50 dark:border-neutral-700 dark:bg-neutral-800">
      {value && failedSrc !== value ? <img src={value} alt="Vista previa del logo" onError={() => setFailedSrc(value)} className="h-full w-full object-contain p-2"/> : <ImagePlus className="text-slate-300 dark:text-neutral-600" size={24}/>}
    </span>
    <div className="min-w-0 flex-1 space-y-3">
      <div className="flex gap-2">
        <Input value={url} onChange={(event) => setUrl(event.target.value)} placeholder="https://ejemplo.com/logo.png" className="text-xs"/>
        <Button type="button" variant="secondary" onClick={() => { const next = url.trim(); if (next) onChange(next); }}><Link2 size={15}/> Usar</Button>
      </div>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <Button type="button" variant="secondary" onClick={() => inputRef.current?.click()}>Subir archivo</Button>
        {value && <button type="button" onClick={() => { onChange(""); setUrl(""); }} className="text-xs font-semibold text-rose-500 hover:underline">Quitar logo</button>}
        <span className="text-xs text-slate-400">Pega un enlace o sube una imagen.</span>
      </div>
    </div>
    <input ref={inputRef} type="file" accept="image/*" className="hidden" onChange={handleFile}/>
  </div>;
}

function BrandLogo({ brand, size = "md" }: { brand: VehicleBrand; size?: "sm" | "md" }) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const box = size === "sm" ? "h-10 w-10" : "h-14 w-14";
  if (brand.logo && failedSrc !== brand.logo) return <span className={`flex ${box} shrink-0 items-center justify-center overflow-hidden rounded-xl bg-white/90 p-1.5 shadow-sm`}><img src={brand.logo} alt={`Logo de ${brand.name}`} onError={() => setFailedSrc(brand.logo ?? null)} className="h-full w-full object-contain"/></span>;
  return <span className={`flex ${box} shrink-0 items-center justify-center rounded-xl bg-white/15 text-white`}><CarFront size={size === "sm" ? 20 : 26}/></span>;
}

type StockFilter = "todos" | "disponible" | "bajo" | "agotado";
type RepuestoFilters = { text: string; stock: StockFilter; category: string };

const EMPTY_FILTERS: RepuestoFilters = { text: "", stock: "todos", category: "Todas" };

const STOCK_CHIPS: { value: StockFilter; label: string }[] = [
  { value: "todos", label: "Todos" },
  { value: "disponible", label: "Disponible" },
  { value: "bajo", label: "Stock bajo" },
  { value: "agotado", label: "Agotado" },
];

/** Filtro rápido: texto libre + estado de stock + categoría. */
function matchesFilters(product: Product, filters: RepuestoFilters) {
  const status = getStockStatus(product.stock);
  if (filters.stock === "disponible" && status !== "in_stock") return false;
  if (filters.stock === "bajo" && status !== "low_stock") return false;
  if (filters.stock === "agotado" && status !== "out_of_stock") return false;
  if (filters.category !== "Todas" && product.category !== filters.category) return false;
  const text = filters.text.trim().toLowerCase();
  if (!text) return true;
  return `${product.name} ${product.sku} ${product.brand} ${product.compatibility}`.toLowerCase().includes(text);
}

function hasActiveFilters(filters: RepuestoFilters) {
  return filters.stock !== "todos" || filters.category !== "Todas" || filters.text.trim() !== "";
}

function RepuestoFilterBar({ filters, onChange, categories, results }: {
  filters: RepuestoFilters;
  onChange: (next: RepuestoFilters) => void;
  categories: string[];
  results: number;
}) {
  const active = hasActiveFilters(filters);
  return <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-neutral-800 dark:bg-neutral-900">
    <div className="flex flex-col gap-3 sm:flex-row">
      <div className="relative flex-1"><Search size={17} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"/><Input value={filters.text} onChange={(event) => onChange({ ...filters, text: event.target.value })} placeholder="Filtrar repuestos por nombre, código, marca o compatibilidad..." className="pl-10"/></div>
      <Select value={filters.category} onChange={(event) => onChange({ ...filters, category: event.target.value })} className="sm:w-52">{categories.map((category) => <option key={category}>{category}</option>)}</Select>
    </div>
    <div className="flex flex-wrap items-center gap-2">
      {STOCK_CHIPS.map((chip) => <button key={chip.value} type="button" onClick={() => onChange({ ...filters, stock: chip.value })} aria-pressed={filters.stock === chip.value} className={`rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${filters.stock === chip.value ? "bg-sky-600 text-white shadow-sm shadow-sky-200 dark:shadow-none" : "bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-neutral-800 dark:text-neutral-300 dark:hover:bg-neutral-700"}`}>{chip.label}</button>)}
      {active && <span className="text-xs text-slate-400">{results} {results === 1 ? "repuesto" : "repuestos"}</span>}
      {active && <button type="button" onClick={() => onChange(EMPTY_FILTERS)} className="ml-auto text-xs font-semibold text-sky-600 hover:underline dark:text-sky-400">Limpiar filtros</button>}
    </div>
  </div>;
}

function RepuestoCard({ product, index, showAddedBy }: { product: Product; index: number; showAddedBy?: boolean }) {
  const stock = getStockPresentation(product.stock);
  return <Card style={stagger(index, 32)} className={`enter-up border p-5 ${stock.surface}`}><div className="flex items-start justify-between"><span className="rounded-xl bg-white/70 p-3 dark:bg-neutral-900/50"><PackageSearch size={22}/></span><Badge tone={stock.tone}>{stock.label}</Badge></div><h2 className="mt-5 font-bold">{product.name}</h2><p className="mt-1 text-xs opacity-70">{product.sku} · {product.brand}</p>{product.description && <p className="mt-1 line-clamp-2 text-xs opacity-60">{product.description}</p>}{showAddedBy && <p className="mt-1 text-xs opacity-60">Agregado por {product.addedBy || "—"}{product.addedAt ? ` · ${shortDate.format(new Date(product.addedAt))}` : ""}</p>}<p className="mt-1 text-xs opacity-70">Año {product.year || "no especificado"}</p><div className="mt-5 flex items-end justify-between"><p className="text-xl font-extrabold">{money(product.price)}</p><p className="text-sm font-bold">{product.stock} piezas</p></div></Card>;
}

function RepuestoGrid({ products, showAddedBy }: { products: Product[]; showAddedBy?: boolean }) {
  return <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{products.map((product, index) => <RepuestoCard key={product.id} product={product} index={index} showAddedBy={showAddedBy}/>)}</div>;
}

export default function PartsCatalog({ products, setProducts, brands, setBrands, user, onHistory, verifyAdminPassword }: {
  products: Product[];
  setProducts: React.Dispatch<React.SetStateAction<Product[]>>;
  brands: VehicleBrand[];
  setBrands: React.Dispatch<React.SetStateAction<VehicleBrand[]>>;
  user: User;
  /** Registra la acción en el historial de inventario. */
  onHistory: (action: InventoryHistoryAction, product: string, detail?: string) => void;
  /** Verifica la contraseña del administrador. Sin ella definida (sesión del
   *  administrador) las acciones se ejecutan directo; con ella, editar y
   *  eliminar marcas piden autorización. Agregar queda siempre libre. */
  verifyAdminPassword?: (password: string) => boolean;
}) {
  const [selected, setSelected] = useState<VehicleBrand | null>(null);
  const [selectedModel, setSelectedModel] = useState<VehicleModel | null>(null);
  const [brandModal, setBrandModal] = useState(false);
  const [editingBrand, setEditingBrand] = useState<VehicleBrand | null>(null);
  const [modelModal, setModelModal] = useState(false);
  const [repuestoModal, setRepuestoModal] = useState(false);
  // El vendedor consulta el catálogo, pero no lo modifica.
  const canManage = can(user.role, "manageInventory");
  // La marca "Agregado por" de cada repuesto es privada del administrador.
  const canViewHistory = can(user.role, "viewHistory");
  // Editar o eliminar una marca existente exige la contraseña del
  // administrador a los demás roles. Agregar marca y modelo queda libre.
  const { guard, pending, clear } = useAdminGuard(verifyAdminPassword);
  const [filters, setFilters] = useState<RepuestoFilters>(EMPTY_FILTERS);
  const [brandName, setBrandName] = useState("");
  const [brandLogo, setBrandLogo] = useState("");
  const filteredBrands = useMemo(() => {
    const text = filters.text.trim().toLowerCase();
    return text ? brands.filter((brand) => brand.name.toLowerCase().includes(text)) : brands;
  }, [brands, filters.text]);
  const categories = useMemo(() => ["Todas", ...new Set([...PRODUCT_CATEGORIES, ...products.map((product) => product.category)])], [products]);
  const rootResults = useMemo(() => products.filter((product) => matchesFilters(product, filters)), [products, filters]);
  const rootFiltering = hasActiveFilters(filters);

  // Al cambiar de marca o de modelo se limpia el filtro rápido para no ocultar piezas.
  useEffect(() => { setFilters(EMPTY_FILTERS); }, [selected?.id, selectedModel?.id]);

  const productsForModel = (model: VehicleModel) => products.filter((product) => product.modelId === model.id || product.compatibility.toLowerCase().includes(model.name.toLowerCase()));

  function openBrandModal(brand: VehicleBrand | null = null) {
    setEditingBrand(brand);
    setBrandName(brand?.name ?? "");
    setBrandLogo(brand?.logo ?? "");
    setBrandModal(true);
  }

  function saveBrand(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editingBrand) {
      // Agregar una marca nueva es libre de verificación.
      setBrands((current) => [...current, { id: crypto.randomUUID(), name: brandName.trim(), logo: brandLogo || undefined, models: [] }]);
      setBrandModal(false);
      setEditingBrand(null);
      return;
    }
    const brand = editingBrand;
    // Editar una marca existente pide la contraseña del administrador. Al
    // cancelar la verificación este modal sigue abierto con los datos intactos.
    guard(`Editar la marca ${brand.name}`, () => {
      const updated = { ...brand, name: brandName.trim(), logo: brandLogo || undefined };
      setBrands((current) => current.map((item) => item.id === updated.id ? updated : item));
      setSelected((current) => current && current.id === updated.id ? updated : current);
      setBrandModal(false);
      setEditingBrand(null);
    });
  }

  function deleteBrand() {
    if (!editingBrand) return;
    const brand = editingBrand;
    // Eliminar una marca existente pide autorización del administrador.
    guard(`Eliminar la marca ${brand.name}`, () => {
      setBrands((current) => current.filter((item) => item.id !== brand.id));
      setSelected(null);
      setBrandModal(false);
      setEditingBrand(null);
    });
  }

  function addModel(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selected) return;
    const data = new FormData(event.currentTarget);
    const model: VehicleModel = { id: crypto.randomUUID(), name: String(data.get("name")).trim() };
    const updated = { ...selected, models: [...selected.models, model] };
    setBrands((current) => current.map((brand) => brand.id === selected.id ? updated : brand));
    setSelected(updated);
    setModelModal(false);
  }

  // El modal de marca no se cierra mientras se pide la contraseña (Escape
  // llegaría a ambos diálogos): cancelar la verificación lo deja abierto.
  const closeBrandModal = () => { if (!pending) { setBrandModal(false); setEditingBrand(null); } };

  // Crea el repuesto en el inventario desde el catálogo de repuestos.
  function saveRepuesto(values: ProductFormValues) {
    setProducts((current) => [withUpdatedStatus({ id: crypto.randomUUID(), branch: "Centro", minStock: defaultMinStock(), status: getStockStatus(values.stock), ...values, addedBy: user.name, addedAt: new Date().toISOString() }), ...current]);
    onHistory("crear", values.name, `Agregado desde el catálogo · stock inicial: ${values.stock} piezas`);
    setRepuestoModal(false);
  }

  // El modal de marca se monta en las tres vistas del catálogo. "Editar marca"
  // está dentro de la vista de una marca y "Agregar marca" en la lista general;
  // si solo se monta en una de ellas, el botón de la otra "no hace nada" hasta
  // que se vuelve atrás y esa vista sí lo renderiza.
  const brandModalNode = <Modal open={brandModal} title={editingBrand ? "Editar marca" : "Agregar marca"} onClose={closeBrandModal}><form onSubmit={saveBrand} className="space-y-5"><Field label="Nombre de la marca"><Input value={brandName} onChange={(event) => setBrandName(event.target.value)} placeholder="Ej. Toyota" required/></Field><div><span className="mb-2 block text-xs font-bold text-slate-700 dark:text-neutral-300">Logo de la marca</span><LogoField value={brandLogo} onChange={setBrandLogo}/></div><div className="flex flex-wrap items-center justify-between gap-3">{editingBrand ? <Button type="button" variant="danger" onClick={deleteBrand}><Trash2 size={16}/> Eliminar marca</Button> : <span/>}<div className="flex gap-2"><Button type="button" variant="secondary" onClick={closeBrandModal}>Cancelar</Button><Button type="submit">{editingBrand ? "Guardar cambios" : "Guardar marca"}</Button></div></div></form></Modal>;

  // El diálogo de verificación se monta en las tres vistas por la misma razón
  // que el modal de marca: la acción puede partir de cualquiera de ellas.
  const verifyModalNode = verifyAdminPassword ? <AdminVerificationModal pending={pending} verify={verifyAdminPassword} onClose={clear}/> : null;

  if (selectedModel && selected) {
    const matching = productsForModel(selectedModel);
    const results = matching.filter((product) => matchesFilters(product, filters));
    return <div className="space-y-6">
      <button onClick={() => setSelectedModel(null)} className="flex items-center gap-2 text-sm font-semibold text-slate-500 hover:text-sky-600"><ArrowLeft size={17}/> Volver a modelos de {selected.name}</button>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex items-center gap-4"><BrandLogo brand={selected}/><div><p className="text-sm font-semibold text-sky-600">{selected.name}</p><h1 className="text-3xl font-extrabold tracking-tight">Repuestos para {selectedModel.name}</h1><p className="mt-1 text-sm text-slate-500">{matching.length} piezas compatibles registradas.</p></div></div>
        {canManage && <Button onClick={() => setRepuestoModal(true)}><Plus size={17}/> Agregar repuesto</Button>}
      </div>
      {matching.length ? <RepuestoFilterBar filters={filters} onChange={setFilters} categories={categories} results={results.length}/> : null}
      {results.length ? <RepuestoGrid products={results} showAddedBy={canViewHistory}/> : matching.length ? <EmptyState icon={<PackageSearch size={34}/>} title="Ningún repuesto coincide con el filtro" description="Ajusta el filtro rápido para ver el resto de las piezas de este modelo." action={<Button variant="secondary" onClick={() => setFilters(EMPTY_FILTERS)}>Limpiar filtros</Button>}/> : <EmptyState icon={<PackagePlus size={34}/>} title="Aún no hay repuestos para este modelo" description={canManage ? "Registra una pieza que no esté en el inventario y se creará automáticamente." : "Cuando el almacén registre piezas para este modelo aparecerán aquí."} action={canManage ? <Button onClick={() => setRepuestoModal(true)}><Plus size={17}/> Agregar repuesto</Button> : undefined}/>}

      <Modal open={repuestoModal} title={`Agregar repuesto a ${selected.name} ${selectedModel.name}`} subtitle="Se creará también en el inventario." onClose={() => setRepuestoModal(false)}>
        <ProductForm key={selectedModel.id} brands={brands} products={products} defaultModelId={selectedModel.id} submitLabel="Guardar repuesto" onCancel={() => setRepuestoModal(false)} onSubmit={saveRepuesto}/>
      </Modal>
      {brandModalNode}
      {verifyModalNode}
    </div>;
  }

  if (selected) return <div className="space-y-6">
    <button onClick={() => setSelected(null)} className="flex items-center gap-2 text-sm font-semibold text-slate-500 hover:text-sky-600"><ArrowLeft size={17}/> Todas las marcas</button>
    <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between"><div className="flex items-center gap-4"><BrandLogo brand={selected}/><div><p className="text-sm font-semibold text-sky-600">Catálogo de repuestos</p><h1 className="text-3xl font-extrabold tracking-tight">{selected.name}</h1><p className="mt-1 text-sm text-slate-500">Selecciona un modelo para consultar sus piezas compatibles.</p></div></div>{canManage && <div className="flex flex-wrap gap-2"><Button variant="secondary" onClick={() => openBrandModal(selected)}><Pencil size={16}/> Editar marca</Button><Button onClick={() => setModelModal(true)}><Plus size={17}/> Agregar modelo</Button></div>}</div>
    {selected.models.length ? <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">{selected.models.map((model, index) => <button key={model.id} style={stagger(index, 32)} onClick={() => setSelectedModel(model)} className="enter-up group rounded-2xl border border-slate-200 bg-white p-5 text-left shadow-sm transition hover:-translate-y-1 hover:border-sky-300 hover:shadow-lg dark:border-neutral-800 dark:bg-neutral-900"><div className="flex items-start justify-between"><span className="rounded-xl bg-sky-50 p-3 text-sky-600 dark:bg-sky-950"><CarFront size={22}/></span><ChevronRight className="text-slate-300 transition group-hover:translate-x-1 group-hover:text-sky-500" size={19}/></div><h2 className="mt-5 text-lg font-bold">{model.name}</h2><p className="mt-1 text-xs text-slate-500">Repuestos compatibles</p><p className="mt-4 text-xs font-semibold text-sky-600">{productsForModel(model).length} repuestos</p></button>)}</div> : <EmptyState icon={<CarFront size={34}/>} title="Aún no hay modelos" description={canManage ? `Agrega el primer modelo para ${selected.name}.` : "Cuando el almacén registre modelos de esta marca aparecerán aquí."} action={canManage ? <Button onClick={() => setModelModal(true)}><Plus size={17}/> Agregar modelo</Button> : undefined}/>}
    <Modal open={modelModal} title={`Agregar modelo a ${selected.name}`} onClose={() => setModelModal(false)} size="sm"><form onSubmit={addModel} className="space-y-4"><Field label="Nombre del modelo" hint="El año del vehículo se registra en cada repuesto."><Input name="name" placeholder="Ej. Corolla" required/></Field><div className="flex justify-end gap-2"><Button type="button" variant="secondary" onClick={() => setModelModal(false)}>Cancelar</Button><Button type="submit">Guardar modelo</Button></div></form></Modal>
    {brandModalNode}
    {verifyModalNode}
  </div>;

  return <div className="space-y-6">
    <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between"><div><h1 className="text-3xl font-extrabold tracking-tight">Repuestos por marca</h1><p className="mt-1 text-sm text-slate-500">Explora el catálogo por marca y modelo del vehículo.</p></div>{canManage && <Button onClick={() => openBrandModal()}><CirclePlus size={17}/> Agregar marca</Button>}</div>
    {brands.length ? <RepuestoFilterBar filters={filters} onChange={setFilters} categories={categories} results={rootResults.length}/> : null}
    {rootFiltering ? <>
      {filteredBrands.length ? <section className="space-y-3"><h2 className="text-xs font-bold uppercase tracking-widest text-slate-400">Marcas que coinciden</h2><div className="flex flex-wrap gap-2">{filteredBrands.map((brand) => <button key={brand.id} onClick={() => setSelected(brand)} className="flex items-center gap-2 rounded-full border border-slate-200 bg-white py-1.5 pl-2 pr-4 text-sm font-semibold transition-colors hover:border-sky-300 hover:text-sky-600 dark:border-neutral-800 dark:bg-neutral-900">{brand.logo ? <img src={brand.logo} alt="" className="h-6 w-6 rounded-full object-contain"/> : <CarFront size={16} className="text-slate-400"/>}{brand.name}</button>)}</div></section> : null}
      {rootResults.length ? <section className="space-y-3"><h2 className="text-xs font-bold uppercase tracking-widest text-slate-400">Repuestos encontrados</h2><RepuestoGrid products={rootResults} showAddedBy={canViewHistory}/></section> : <EmptyState icon={<PackageSearch size={34}/>} title="Ningún repuesto coincide con el filtro" description="Prueba con otro término o ajusta los filtros de stock y categoría." action={<Button variant="secondary" onClick={() => setFilters(EMPTY_FILTERS)}>Limpiar filtros</Button>}/>}
    </> : (filteredBrands.length ? <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{filteredBrands.map((brand, index) => <button key={brand.id} style={stagger(index, 32)} onClick={() => setSelected(brand)} className="enter-up group overflow-hidden rounded-2xl border border-slate-200 bg-white text-left shadow-sm transition hover:-translate-y-1 hover:shadow-xl dark:border-neutral-800 dark:bg-neutral-900"><div className={`flex h-28 items-center justify-between bg-gradient-to-br p-6 text-white ${brandStyles[index % brandStyles.length]}`}><span className="text-2xl font-black tracking-tight">{brand.name}</span><BrandLogo brand={brand}/></div><div className="flex items-center p-5"><div><p className="text-sm font-bold">{brand.models.length} modelos registrados</p><p className="text-xs text-slate-500">Repuestos compatibles por modelo</p></div><ChevronRight className="ml-auto text-slate-300 transition group-hover:translate-x-1 group-hover:text-sky-600"/></div></button>)}</div> : <EmptyState icon={<CarFront size={34}/>} title={brands.length ? "Sin resultados" : "Aún no hay marcas"} description={brands.length ? "Prueba con otro término de búsqueda." : canManage ? "Agrega tu primera marca y su logo para empezar el catálogo." : "Cuando el almacén registre marcas podrás explorarlas aquí."} action={brands.length || !canManage ? undefined : <Button onClick={() => openBrandModal()}><CirclePlus size={17}/> Agregar marca</Button>}/>)}
    {brandModalNode}
    {verifyModalNode}
  </div>;
}
