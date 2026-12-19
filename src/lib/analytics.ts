import type { Product, Sale } from "../types";

const PALETTE = ["#0284c7", "#38bdf8", "#22c55e", "#f59e0b", "#cbd5e1"];

export type TrendRange = "7" | "30" | "12";

const weekdayFormat = new Intl.DateTimeFormat("es-VE", { weekday: "short" });
const dayMonthFormat = new Intl.DateTimeFormat("es-VE", { day: "numeric", month: "short" });
const monthFormat = new Intl.DateTimeFormat("es-VE", { month: "short" });

/** Momento real de una venta. Las registradas antes de este cambio solo decían "Hoy". */
export function saleTime(sale: Sale): Date | null {
  if (sale.recordedAt) {
    const time = new Date(sale.recordedAt);
    return Number.isNaN(time.getTime()) ? null : time;
  }
  return sale.date.startsWith("Hoy") ? new Date() : null;
}

export function sumTotals(sales: Sale[]) {
  return sales.reduce((sum, sale) => sum + sale.total, 0);
}

export function sumSubtotals(sales: Sale[]) {
  return sales.reduce((sum, sale) => sum + sale.subtotal, 0);
}

export function sumTaxes(sales: Sale[]) {
  return sales.reduce((sum, sale) => sum + sale.tax, 0);
}

export function averageTicket(sales: Sale[]) {
  return sales.length ? sumTotals(sales) / sales.length : 0;
}

export function topProducts(sales: Sale[], limit = 4) {
  const totals = new Map<string, { name: string; quantity: number }>();
  for (const sale of sales) {
    for (const item of sale.items) {
      const current = totals.get(item.productId) ?? { name: item.name, quantity: 0 };
      current.quantity += item.quantity;
      totals.set(item.productId, current);
    }
  }
  return [...totals.values()].sort((a, b) => b.quantity - a.quantity).slice(0, limit);
}

/** Distribución de ventas por categoría, en porcentaje, a partir de las ventas reales. */
export function categoryDistribution(sales: Sale[], products: Product[]) {
  const totals = new Map<string, number>();
  for (const sale of sales) {
    for (const item of sale.items) {
      const category = products.find((product) => product.id === item.productId)?.category ?? "Otros";
      totals.set(category, (totals.get(category) ?? 0) + item.price * item.quantity);
    }
  }
  const entries = [...totals.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5);
  const total = entries.reduce((sum, [, value]) => sum + value, 0) || 1;
  return entries.map(([name, value], index) => ({
    name,
    value: Math.round((value / total) * 100),
    color: PALETTE[index % PALETTE.length],
  }));
}

/** Total facturado entre dos fechas, a partir del momento real de cada venta. */
function revenueBetween(sales: Sale[], from: Date, to: Date) {
  return sales
    .filter((sale) => { const time = saleTime(sale); return time !== null && time >= from && time < to; })
    .reduce((sum, sale) => sum + sale.total, 0);
}

/** Serie de ingresos reales por día (o por mes) hasta hoy, con fechas reales. */
export function salesSeries(sales: Sale[], range: TrendRange, now = new Date()) {
  if (range === "12") {
    const months: { name: string; sales: number }[] = [];
    for (let i = 11; i >= 0; i--) {
      const from = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const to = new Date(now.getFullYear(), now.getMonth() - i + 1, 1);
      months.push({ name: monthFormat.format(from), sales: revenueBetween(sales, from, to) });
    }
    return months;
  }

  const days = range === "7" ? 7 : 30;
  const points: { name: string; sales: number }[] = [];
  for (let i = days - 1; i >= 0; i--) {
    const from = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
    const to = new Date(from);
    to.setDate(to.getDate() + 1);
    const weekday = weekdayFormat.format(from);
    points.push({
      name: range === "7" ? `${weekday.charAt(0).toUpperCase()}${weekday.slice(1)} ${from.getDate()}` : dayMonthFormat.format(from),
      sales: revenueBetween(sales, from, to),
    });
  }
  return points;
}

/**
 * Comparativa real de ingresos: los últimos `days` días frente a los `days`
 * anteriores. Da vida a los gráficos de Ganancias y Análisis de ventas, que
 * antes mostraban una serie de ejemplo en cero.
 */
export function revenueComparison(sales: Sale[], days: number, now = new Date()) {
  const points: { name: string; sales: number; previous: number }[] = [];
  for (let i = days - 1; i >= 0; i--) {
    const current = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
    const next = new Date(current);
    next.setDate(next.getDate() + 1);
    const before = new Date(now.getFullYear(), now.getMonth(), now.getDate() - days - i);
    const beforeNext = new Date(before);
    beforeNext.setDate(beforeNext.getDate() + 1);
    points.push({
      name: dayMonthFormat.format(current),
      sales: revenueBetween(sales, current, next),
      previous: revenueBetween(sales, before, beforeNext),
    });
  }
  return points;
}
