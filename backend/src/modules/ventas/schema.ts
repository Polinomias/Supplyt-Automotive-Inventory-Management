import { z } from "zod";
import { paginationQuery } from "../../shared/http";

export const ventaItemSchema = z.object({
  productoId: z.string().min(1, "El producto es obligatorio"),
  cantidad: z.coerce.number().int().positive("La cantidad debe ser mayor a 0"),
  /** Descuento de la línea en porcentaje (0–100). */
  descuento: z.coerce.number().min(0).max(100).default(0),
});

export const createVentaSchema = z.object({
  cliente: z.string().min(1).default("Cliente mostrador"),
  sucursalId: z.string().min(1, "La sucursal es obligatoria"),
  metodoPagoId: z.string().min(1, "El método de pago es obligatorio"),
  moneda: z.enum(["USD", "BS"]).default("USD"),
  tasaCambio: z.coerce.number().positive().optional(),
  /** Descuento global en porcentaje (0–100) aplicado sobre el subtotal. */
  descuento: z.coerce.number().min(0).max(100).default(0),
  items: z.array(ventaItemSchema).min(1, "La venta debe tener al menos un producto"),
});

export const anularVentaSchema = z.object({
  motivo: z.string().min(3, "Indica el motivo de la anulación"),
});

export const listVentasQuery = paginationQuery.extend({
  q: z.string().trim().optional(),
  sucursalId: z.string().optional(),
  metodoPagoId: z.string().optional(),
  estado: z.enum(["COMPLETADA", "PENDIENTE", "ANULADA"]).optional(),
  desde: z.string().optional(),
  hasta: z.string().optional(),
});

export const comprobanteQuery = z.object({
  formato: z.enum(["json", "pdf"]).default("json"),
});

export const idParam = z.object({ id: z.string().min(1) });

export type CreateVentaInput = z.infer<typeof createVentaSchema>;
export type VentaItemInput = z.infer<typeof ventaItemSchema>;
