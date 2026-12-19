import { z } from "zod";
import { paginationQuery } from "../../shared/http";

export const createCategoriaSchema = z.object({
  nombre: z.string().min(2, "El nombre es obligatorio"),
  descripcion: z.string().nullish(),
});
export const updateCategoriaSchema = createCategoriaSchema.partial();

export const createMarcaSchema = z.object({
  nombre: z.string().min(2, "El nombre es obligatorio"),
  pais: z.string().nullish(),
});
export const updateMarcaSchema = createMarcaSchema.partial();

export const createModeloSchema = z.object({
  marcaId: z.string().min(1, "La marca es obligatoria"),
  nombre: z.string().min(1, "El nombre es obligatorio"),
  anioDesde: z.coerce.number().int().min(1900).max(2100).nullish(),
  anioHasta: z.coerce.number().int().min(1900).max(2100).nullish(),
});
export const updateModeloSchema = createModeloSchema.partial();

export const listCatalogoQuery = paginationQuery.extend({
  q: z.string().trim().optional(),
  marcaId: z.string().optional(),
});

export const idParam = z.object({ id: z.string().min(1) });
