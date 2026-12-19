import { z } from "zod";
import { optionalBoolean, paginationQuery } from "../../shared/http";

export const estadoEnum = z.enum(["in_stock", "low_stock", "out_of_stock"]);

export const stockInicialItem = z.object({
  sucursalId: z.string().min(1),
  stock: z.coerce.number().int().min(0),
});

export const createProductoSchema = z.object({
  sku: z.string().min(2, "El SKU es obligatorio"),
  nombre: z.string().min(2, "El nombre es obligatorio"),
  descripcion: z.string().nullish(),
  categoriaId: z.string().min(1, "La categoría es obligatoria"),
  marcaId: z.string().nullish(),
  precioCosto: z.coerce.number().min(0).default(0),
  precioVenta: z.coerce.number().min(0, "El precio debe ser mayor o igual a 0"),
  imagen: z.string().nullish(),
  stockMinimo: z.coerce.number().int().min(0).default(0),
  activo: z.boolean().default(true),
  stockInicial: z.array(stockInicialItem).optional(),
  compatibilidadIds: z.array(z.string()).optional(),
});

export const updateProductoSchema = z.object({
  sku: z.string().min(2).optional(),
  nombre: z.string().min(2).optional(),
  descripcion: z.string().nullish(),
  categoriaId: z.string().min(1).optional(),
  marcaId: z.string().nullish(),
  precioCosto: z.coerce.number().min(0).optional(),
  precioVenta: z.coerce.number().min(0).optional(),
  imagen: z.string().nullish(),
  stockMinimo: z.coerce.number().int().min(0).optional(),
  activo: z.boolean().optional(),
});

export const listProductosQuery = paginationQuery.extend({
  q: z.string().trim().optional(),
  categoriaId: z.string().optional(),
  marcaId: z.string().optional(),
  sucursalId: z.string().optional(),
  estado: estadoEnum.optional(),
  activo: optionalBoolean,
  precioMin: z.coerce.number().min(0).optional(),
  precioMax: z.coerce.number().min(0).optional(),
});

export const compatibilidadBody = z.object({
  modeloId: z.string().min(1, "El modelo es obligatorio"),
});

export const idParam = z.object({ id: z.string().min(1) });
export const twoIdParam = z.object({ id: z.string().min(1), modeloId: z.string().min(1) });

export type CreateProductoInput = z.infer<typeof createProductoSchema>;
export type UpdateProductoInput = z.infer<typeof updateProductoSchema>;
