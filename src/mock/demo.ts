import type { Branch, InventoryHistoryEntry, PaymentMethod, Product, Sale, Supplier, Tax } from "../types";
import { PRODUCT_CATEGORIES } from "../lib/catalog";

/**
 * Datos del "Modo explicativo": un juego de información ambientado en Cabimas
 * (Zulia) para explicar el sistema y asesorar sobre cada repuesto, sin tocar la
 * información real del negocio. Se generan con fechas relativas a hoy para que
 * los reportes y gráficos de los últimos 7 días siempre tengan contenido.
 */

export type DemoBackup = {
  products: Product[];
  sales: Sale[];
  suppliers: Supplier[];
  branches: Branch[];
  taxes: Tax[];
  paymentMethods: PaymentMethod[];
  /** Historial de inventario real, para restaurarlo al desactivar el modo. */
  inventoryHistory: InventoryHistoryEntry[];
};

const CENTRO = "Cabimas Centro";
const LAS_40 = "Sucursal Las 40's";
const BELLO_MONTE = "Bello Monte";

const S = (value: number) => Number(value.toFixed(2));

/** Productos de demostración con su asesoría: a quién va destinado cada uno. */
const DEMO_PRODUCTS: (Pick<Product, "name" | "category" | "brand" | "compatibility" | "year" | "price" | "stock"> & {
  branch: string;
  description: string;
})[] = [
  { name: "Pastillas de freno cerámicas", category: "Frenos", brand: "Brembo", compatibility: "Toyota Corolla", year: "2014–2019", price: 28.5, stock: 14, branch: CENTRO, description: "Para taxistas y carros de uso diario: frenado silencioso y sin polvo en las llantas." },
  { name: "Aceite sintético 5W30 (1 L)", category: "Lubricantes", brand: "Mobil", compatibility: "Vehículos a gasolina", year: "2010–2022", price: 12, stock: 40, branch: CENTRO, description: "Cambio recomendado cada 8.000 km; ideal para el tráfico de la Intercomunal de Cabimas." },
  { name: "Filtro de aire", category: "Filtros", brand: "Wix", compatibility: "Chevrolet Aveo", year: "2009–2017", price: 9.5, stock: 6, branch: LAS_40, description: "Para carros de trabajo en la costa del lago: retiene el polvo y el salitre." },
  { name: "Bujías de iridio (juego de 4)", category: "Eléctrico", brand: "NGK", compatibility: "Nissan Sentra", year: "2013–2019", price: 9, stock: 0, branch: CENTRO, description: "Arranque más fácil y menor consumo de gasolina; pensadas para la ruta Cabimas–Maracaibo." },
  { name: "Batería sellada 12V 70Ah", category: "Eléctrico", brand: "Zumo", compatibility: "Vehículos ligeros", year: "Universal", price: 115, stock: 8, branch: CENTRO, description: "Batería Venezolana para el calor del Zulia: soporta el aire acondicionado a tope." },
  { name: "Amortiguadores delanteros (par)", category: "Suspensión", brand: "Monroe", compatibility: "Ford Fiesta", year: "2012–2017", price: 95, stock: 5, branch: LAS_40, description: "Devuelve la estabilidad sobre los badenes y las calles de Las 40's." },
  { name: "Kit de correa de distribución", category: "Motor", brand: "Gates", compatibility: "Renault Logan", year: "2013–2020", price: 32, stock: 12, branch: BELLO_MONTE, description: "Mantenimiento preventivo: evita daños mayores y el carro no queda varado." },
  { name: "Radiador de aluminio", category: "Motor", brand: "Koyorad", compatibility: "Toyota Hilux", year: "2011–2019", price: 180, stock: 4, branch: CENTRO, description: "Para motores que sufren recalentamiento en el tráfico y el sol de Cabimas." },
  { name: "Kit de embrague", category: "Transmisión", brand: "Luk", compatibility: "Ford Fiesta", year: "2012–2017", price: 145, stock: 3, branch: BELLO_MONTE, description: "Para carros familiares de uso intenso; se recomienda revisar el volante al cambiarlo." },
  { name: "Faros LED H4 (par)", category: "Accesorios", brand: "Osram", compatibility: "Uso universal", year: "Universal", price: 45, stock: 22, branch: CENTRO, description: "Ilumina de verdad en la vía nocturna Cabimas–Maracaibo y reduce la fatiga visual." },
  { name: "Estéreo CarPlay y Android Auto", category: "Accesorios", brand: "Pioneer", compatibility: "Uso universal", year: "Universal", price: 120, stock: 9, branch: LAS_40, description: "Para taxis y transporte: mapas, música y llamadas sin soltar el volante." },
  { name: "Fundas de asiento de cuero sintético", category: "Accesorios", brand: "Autoestilo", compatibility: "Uso universal", year: "Universal", price: 60, stock: 15, branch: CENTRO, description: "Protege los asientos del sol; ideal para carros estacionados a la intemperie." },
  { name: "Limpiaparabrisas (par)", category: "Carrocería", brand: "Bosch", compatibility: "Uso universal", year: "Universal", price: 18, stock: 25, branch: LAS_40, description: "Hule resistente al sol del lago; se recomienda cambiarlo cada 6 meses." },
  { name: "Bomba de agua", category: "Motor", brand: "Gates", compatibility: "Chevrolet Aveo", year: "2009–2017", price: 38, stock: 7, branch: BELLO_MONTE, description: "Para motores con tendencia a recalentarse; se recomienda revisar el termostato con ella." },
  { name: "Rótulas de suspensión (par)", category: "Suspensión", brand: "Moog", compatibility: "Toyota Corolla", year: "2014–2019", price: 42, stock: 11, branch: CENTRO, description: "Endereza la dirección y elimina el traqueteo en las calles dañadas." },
  { name: "Sensor de oxígeno", category: "Eléctrico", brand: "Denso", compatibility: "Hyundai Accent", year: "2011–2018", price: 55, stock: 6, branch: LAS_40, description: "Corrige el consumo elevado de gasolina y apaga la luz de check engine." },
];

/** Guía que se muestra en Configuración: cada producto y a quién va destinado. */
export const DEMO_GUIDE = DEMO_PRODUCTS.map((product) => ({
  name: product.name,
  compatibility: product.compatibility,
  description: product.description,
}));

const dayFormat = new Intl.DateTimeFormat("es-VE", { weekday: "short", day: "numeric", month: "short" });

/** Construye el juego de datos de demostración con fechas relativas a hoy. */
export function buildDemoData(now = new Date()): DemoBackup {
  // Fecha ISO de un momento relativo a hoy, para que el historial siempre luzca fresco.
  const historyAt = (daysAgo: number, hour: number, minute: number) =>
    new Date(now.getFullYear(), now.getMonth(), now.getDate() - daysAgo, hour, minute, 0).toISOString();

  // Quién vende en cada sucursal de la demostración.
  const sellers: Record<string, string> = {
    [CENTRO]: "Nelson Ferrer",
    [LAS_40]: "Yudith Pirela",
    [BELLO_MONTE]: "Jesús Rincón",
  };

  // Historial de inventario de ejemplo: altas, edición, ajuste, duplicado y baja.
  const inventoryHistory: InventoryHistoryEntry[] = [
    { id: "demo-h-1", at: historyAt(6, 8, 30), user: "Nelson Ferrer", action: "crear", product: "Pastillas de freno cerámicas", detail: "Stock inicial: 16 piezas" },
    { id: "demo-h-2", at: historyAt(6, 9, 10), user: "Nelson Ferrer", action: "crear", product: "Aceite sintético 5W30 (1 L)", detail: "Stock inicial: 48 piezas" },
    { id: "demo-h-3", at: historyAt(6, 10, 5), user: "Yudith Pirela", action: "crear", product: "Filtro de aire", detail: "Stock inicial: 10 piezas" },
    { id: "demo-h-4", at: historyAt(6, 11, 20), user: "Nelson Ferrer", action: "crear", product: "Bujías de iridio (juego de 4)", detail: "Stock inicial: 12 piezas" },
    { id: "demo-h-5", at: historyAt(6, 16, 45), user: "Nelson Ferrer", action: "crear", product: "Batería sellada 12V 70Ah", detail: "Stock inicial: 10 piezas" },
    { id: "demo-h-6", at: historyAt(5, 9, 0), user: "Jesús Rincón", action: "crear", product: "Kit de embrague", detail: "Stock inicial: 4 piezas" },
    { id: "demo-h-7", at: historyAt(5, 14, 30), user: "Yudith Pirela", action: "crear", product: "Limpiaparabrisas (par)", detail: "Stock inicial: 30 piezas" },
    { id: "demo-h-8", at: historyAt(4, 8, 15), user: "Nelson Ferrer", action: "ajuste", product: "Aceite sintético 5W30 (1 L)", detail: "Salida de 4 · quedan 44 piezas" },
    { id: "demo-h-9", at: historyAt(4, 9, 5), user: "Admin", action: "editar", product: "Radiador de aluminio", detail: "Datos actualizados · quedan 4 piezas" },
    { id: "demo-h-10", at: historyAt(4, 12, 40), user: "Jesús Rincón", action: "duplicar", product: "Kit de correa de distribución (copia)", detail: "Copia de Kit de correa de distribución (CAB-0007)" },
    { id: "demo-h-11", at: historyAt(3, 10, 20), user: "Admin", action: "eliminar", product: "Radiador de plástico (descontinuado)", detail: "Se eliminó con 2 piezas en existencia" },
    { id: "demo-h-12", at: historyAt(3, 15, 10), user: "Yudith Pirela", action: "ajuste", product: "Sensor de oxígeno", detail: "Entrada de 2 · quedan 6 piezas" },
  ];

  const products: Product[] = DEMO_PRODUCTS.map((product, index) => ({
    id: `demo-${index + 1}`,
    sku: `CAB-${String(index + 1).padStart(4, "0")}`,
    name: product.name,
    category: product.category,
    brand: product.brand,
    compatibility: product.compatibility,
    year: product.year,
    price: product.price,
    stock: product.stock,
    minStock: 5,
    branch: product.branch,
    status: "in_stock",
    description: product.description,
  }));

  const findProduct = (suffix: string) => {
    const product = products.find((item) => item.id === `demo-${suffix}`);
    if (!product) throw new Error(`producto demo-${suffix} no encontrado`);
    return product;
  };

  const sales: Sale[] = [];
  let saleNumber = 0;
  const buildSale = (
    daysAgo: number,
    hour: number,
    minute: number,
    customer: string,
    branch: string,
    paymentMethod: string,
    items: [string, number][],
  ) => {
    const when = new Date(now.getFullYear(), now.getMonth(), now.getDate() - daysAgo, hour, minute, 0);
    const lines = items.map(([suffix, quantity]) => {
      const product = findProduct(suffix);
      return { productId: product.id, name: product.name, quantity, price: product.price };
    });
    const subtotal = S(lines.reduce((sum, item) => sum + item.price * item.quantity, 0));
    const tax = S(subtotal * 0.16);
    saleNumber += 1;
    sales.push({
      id: `V-${1000 + saleNumber}`,
      date: daysAgo === 0 ? `Hoy, ${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}` : `${dayFormat.format(when)}, ${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`,
      recordedAt: when.toISOString(),
      customer,
      branch,
      paymentMethod,
      items: lines,
      subtotal,
      tax,
      total: S(subtotal + tax),
      status: "Completada",
    });
    // La venta descarga existencias: cada artículo queda en el historial de inventario.
    for (const line of lines) {
      inventoryHistory.push({
        id: `demo-h-v-${1000 + saleNumber}-${line.productId}`,
        at: when.toISOString(),
        user: sellers[branch] ?? "Vendedor",
        action: "venta",
        product: line.name,
        detail: `−${line.quantity} por la venta V-${1000 + saleNumber} · ${customer}`,
      });
    }
  };

  // Historial repartido en los últimos 5 días para alimentar reportes y gráficos.
  buildSale(4, 9, 20, "Luis Villalobos (Corolla de trabajo)", CENTRO, "Efectivo (USD)", [["2", 4]]);
  buildSale(3, 10, 45, "Taller Bello Monte", BELLO_MONTE, "Pago Móvil (Bs.)", [["8", 1]]);
  buildSale(3, 15, 30, "María Cárdenas", CENTRO, "Zelle", [["13", 1], ["3", 1]]);
  buildSale(2, 8, 55, "Flota Taxi La Rosa", LAS_40, "Pago Móvil (Bs.)", [["1", 2]]);
  buildSale(2, 16, 10, "Yorman Pérez (Aveo)", CENTRO, "Efectivo (USD)", [["14", 1], ["2", 2]]);
  buildSale(1, 11, 25, "Transporte Golfito C.A.", CENTRO, "Transferencia (Bs.)", [["5", 2]]);
  buildSale(1, 17, 40, "Ana Ríos (Fiesta familiar)", BELLO_MONTE, "Zelle", [["11", 1]]);
  buildSale(0, 9, 15, "Jesús Rincón (mecánico)", CENTRO, "Efectivo (USD)", [["7", 2]]);
  buildSale(0, 10, 40, "Dayana Uzcátegui", LAS_40, "Pago Móvil (Bs.)", [["12", 1], ["13", 1]]);
  buildSale(0, 12, 5, "Taller Bello Monte", BELLO_MONTE, "Transferencia (Bs.)", [["6", 1]]);

  // Los datos vivos van de lo más reciente a lo más antiguo, como las ventas reales.
  sales.reverse();

  const branches: Branch[] = [
    { id: "demo-branch-1", name: CENTRO, address: "Av. Intercomunal, sector La Rosa, Cabimas", manager: "Nelson Ferrer", phone: "0261-555-0101", active: true, sales: 0, stock: 0 },
    { id: "demo-branch-2", name: LAS_40, address: "Av. Principal de Las 40's, Cabimas", manager: "Yudith Pirela", phone: "0261-555-0102", active: true, sales: 0, stock: 0 },
    { id: "demo-branch-3", name: BELLO_MONTE, address: "Vía Bello Monte, Cabimas", manager: "Jesús Rincón", phone: "0261-555-0103", active: true, sales: 0, stock: 0 },
  ];
  for (const branch of branches) {
    branch.sales = S(sales.filter((sale) => sale.branch === branch.name).reduce((sum, sale) => sum + sale.total, 0));
    branch.stock = products.filter((product) => product.branch === branch.name).reduce((sum, product) => sum + product.stock, 0);
  }

  const suppliers: Supplier[] = [
    { id: "demo-sup-1", name: "Autopartes El Lago C.A. (Cabimas)", contact: "Gerardo Villalobos", phone: "0261-555-0201", categories: ["Frenos", "Suspensión"], active: true },
    { id: "demo-sup-2", name: "Inversiones La Rosa Motors", contact: "Karelis Ferrer", phone: "0261-555-0202", categories: ["Motor", "Filtros"], active: true },
    { id: "demo-sup-3", name: "Importadora Zulia Auto", contact: "Douglas Pirela", phone: "0261-555-0203", categories: ["Accesorios", "Eléctrico"], active: true },
    { id: "demo-sup-4", name: "Distribuidora 40's Repuestos", contact: "María Cárdenas", phone: "0261-555-0204", categories: ["Lubricantes", "Transmisión"], active: false },
  ];

  const taxes: Tax[] = [
    { id: "demo-tax-1", name: "IVA", percentage: 16, categories: [...PRODUCT_CATEGORIES], active: true },
    { id: "demo-tax-2", name: "Exento — maquinaria agrícola", percentage: 0, categories: ["Lubricantes"], active: false },
  ];

  const paymentMethods: PaymentMethod[] = [
    { id: "demo-pay-1", name: "Efectivo (USD)", currency: "USD", active: true },
    { id: "demo-pay-2", name: "Pago Móvil (Bs.)", currency: "Bs.", active: true },
    { id: "demo-pay-3", name: "Zelle", currency: "USD", active: true },
    { id: "demo-pay-4", name: "Transferencia (Bs.)", currency: "Bs.", active: true },
  ];

  return { products, sales, suppliers, branches, taxes, paymentMethods, inventoryHistory };
}
