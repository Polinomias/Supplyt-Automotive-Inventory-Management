/** Convierte Decimal | number | string | null a number (redondeo a 2 decimales). */
export function num(value: unknown, decimals = 2): number {
  if (value === null || value === undefined) return 0;
  const n = typeof value === "number" ? value : Number(value);
  if (Number.isNaN(n)) return 0;
  const factor = 10 ** decimals;
  return Math.round(n * factor) / factor;
}

/** Redondeo monetario a 2 decimales. */
export function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}
