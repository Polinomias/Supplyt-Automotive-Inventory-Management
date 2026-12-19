import { z } from "zod";
import { optionalBoolean, paginationQuery } from "../../shared/http";

export const createImpuestoSchema = z.object({
  nombre: z.string().min(2, "El nombre es obligatorio"),
  porcentaje: z.coerce.number().min(0, "El porcentaje no puede ser negativo").max(100, "Máximo 100%"),
  activo: z.boolean().default(true),
  categoriasIds: z.array(z.string()).default([]),
});

export const updateImpuestoSchema = createImpuestoSchema.partial();

export const listImpuestosQuery = paginationQuery.extend({
  q: z.string().trim().optional(),
  activo: optionalBoolean,
});

export const idParam = z.object({ id: z.string().min(1) });
