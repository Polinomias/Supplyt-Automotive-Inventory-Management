import type { Product, StockStatus } from "../types";

export function getStockStatus(stock: number): StockStatus {
  if (stock <= 5) return stock === 0 ? "out_of_stock" : "low_stock";
  if (stock <= 10) return "low_stock";
  return "in_stock";
}

export function getStockPresentation(stock: number) {
  if (stock <= 5) return {
    label: stock === 0 ? "Agotado" : "Crítico",
    tone: "danger" as const,
    surface: "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-900",
  };
  if (stock <= 10) return {
    label: "Stock bajo",
    tone: "warning" as const,
    surface: "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-900",
  };
  return {
    label: "Disponible",
    tone: "success" as const,
    surface: "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-900",
  };
}

export function withUpdatedStatus(product: Product): Product {
  return { ...product, status: getStockStatus(product.stock) };
}
