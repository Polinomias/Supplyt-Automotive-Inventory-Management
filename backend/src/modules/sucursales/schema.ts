import { z } from "zod";
import { optionalBoolean, paginationQuery } from "../../shared/http";

export const createSucursalSchema = z.object({
  nombre: z.string().min(2, "El nombre es obligatorio"),
  direccion: z.string().min(2, "La dirección es obligatoria"),
  encargado: z.string().nullish(),
  telefono: z.string().nullish(),
  activa: z.boolean().default(true),
});

export const updateSucursalSchema = createSucursalSchema.partial();

export const listSucursalesQuery = paginationQuery.extend({
  q: z.string().trim().optional(),
  activa: optionalBoolean,
});

export const idParam = z.object({ id: z.string().min(1) });
