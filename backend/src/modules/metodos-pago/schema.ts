import { z } from "zod";
import { optionalBoolean, paginationQuery } from "../../shared/http";

export const monedaEnum = z.enum(["USD", "BS"]);

export const createMetodoPagoSchema = z.object({
  nombre: z.string().min(2, "El nombre es obligatorio"),
  moneda: monedaEnum.default("USD"),
  activo: z.boolean().default(true),
});

export const updateMetodoPagoSchema = createMetodoPagoSchema.partial();

export const listMetodosPagoQuery = paginationQuery.extend({
  q: z.string().trim().optional(),
  activo: optionalBoolean,
});

export const idParam = z.object({ id: z.string().min(1) });
