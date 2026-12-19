import { z } from "zod";

export const rangoQuery = z.object({
  desde: z.string().optional(),
  hasta: z.string().optional(),
});

export const agruparQuery = rangoQuery.extend({
  agrupar: z.enum(["dia", "semana", "mes"]).default("dia"),
});

export const topQuery = rangoQuery.extend({
  limit: z.coerce.number().int().min(1).max(50).default(5),
});

export const exportQuery = rangoQuery.extend({
  tipo: z.enum(["ventas", "productos", "inventario", "movimientos"]).default("ventas"),
});

export type RangoInput = z.infer<typeof rangoQuery>;
export type AgruparInput = z.infer<typeof agruparQuery>;
export type TopInput = z.infer<typeof topQuery>;
export type ExportInput = z.infer<typeof exportQuery>;

/** Rango por defecto: últimos 30 días. */
export function resolveRange(desde?: string, hasta?: string): { desde: Date; hasta: Date } {
  const hastaDate = hasta ? new Date(hasta) : new Date();
  const desdeDate = desde ? new Date(desde) : new Date(hastaDate.getTime() - 30 * 86400 * 1000);
  return { desde: desdeDate, hasta: hastaDate };
}
