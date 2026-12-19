export type StockStatus = "in_stock" | "low_stock" | "out_of_stock";

/**
 * Calcula el estado del producto a partir del stock total
 * y su stock mínimo configurado.
 */
export function computeEstado(stock: number, stockMinimo: number): StockStatus {
  if (stock <= 0) return "out_of_stock";
  if (stock <= stockMinimo) return "low_stock";
  return "in_stock";
}

/** Genera el siguiente folio de venta a partir del último número usado. */
export function nextFolio(lastFolio: string | null | undefined, base = 1000): string {
  const match = lastFolio ? /V-(\d+)/.exec(lastFolio) : null;
  const current = match ? Number(match[1]) : base;
  return `V-${current + 1}`;
}
