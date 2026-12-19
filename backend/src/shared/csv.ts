/** Serializa filas a CSV (con BOM opcional para Excel). */
export function toCsv(rows: Record<string, unknown>[], columns?: string[]): string {
  if (rows.length === 0) return "";
  const cols = columns ?? Object.keys(rows[0]);
  const escape = (value: unknown): string => {
    if (value === null || value === undefined) return "";
    const str = String(value);
    return /[",\n;]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str;
  };
  const header = cols.join(",");
  const body = rows.map((row) => cols.map((col) => escape(row[col])).join(","));
  return [header, ...body].join("\n");
}

export function csvWithBom(rows: Record<string, unknown>[], columns?: string[]): string {
  return "\uFEFF" + toCsv(rows, columns);
}
