import type { Product } from "../types";

/** Categorías predeterminadas para clasificar los repuestos. */
export const PRODUCT_CATEGORIES = [
  "Frenos",
  "Lubricantes",
  "Eléctrico",
  "Filtros",
  "Motor",
  "Suspensión",
  "Transmisión",
  "Dirección",
  "Carrocería",
  "Accesorios",
];

/** Genera un código único y legible para un repuesto nuevo (ej. REP-0001). */
export function generateSku(products: Product[]) {
  const used = new Set(products.map((product) => product.sku.toUpperCase()));
  let index = products.length + 1;
  let sku = `REP-${String(index).padStart(4, "0")}`;
  while (used.has(sku)) {
    index += 1;
    sku = `REP-${String(index).padStart(4, "0")}`;
  }
  return sku;
}

/** Umbral de stock por defecto, tomado de Configuración → Inventario. */
export function defaultMinStock() {
  try {
    const raw = window.localStorage.getItem("supply.settings");
    if (!raw) return 5;
    const value = JSON.parse(raw) as { inventario?: { umbralMinimo?: number } };
    const umbral = value?.inventario?.umbralMinimo;
    return typeof umbral === "number" && umbral >= 0 ? umbral : 5;
  } catch {
    return 5;
  }
}
