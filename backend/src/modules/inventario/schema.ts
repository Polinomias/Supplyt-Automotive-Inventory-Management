import { z } from "zod";
import { paginationQuery } from "../../shared/http";

export const tipoMovimientoEnum = z.enum(["ENTRADA", "SALIDA", "AJUSTE", "TRANSFERENCIA"]);

export const createMovimientoSchema = z
  .object({
    productoId: z.string().min(1, "El producto es obligatorio"),
    tipo: tipoMovimientoEnum,
    cantidad: z.coerce.number().int().min(0, "La cantidad no puede ser negativa"),
    motivo: z.string().nullish(),
    referencia: z.string().nullish(),
    /** Sucursal para ENTRADA / SALIDA / AJUSTE */
    sucursalId: z.string().optional(),
    /** Sucursales para TRANSFERENCIA */
    sucursalOrigenId: z.string().optional(),
    sucursalDestinoId: z.string().optional(),
  })
  .superRefine((data, ctx) => {
    const needsBranch = data.tipo !== "TRANSFERENCIA";
    if (needsBranch && !data.sucursalId) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "sucursalId es obligatorio para ENTRADA, SALIDA y AJUSTE",
        path: ["sucursalId"],
      });
    }
    if (data.tipo === "TRANSFERENCIA") {
      if (!data.sucursalOrigenId || !data.sucursalDestinoId) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "sucursalOrigenId y sucursalDestinoId son obligatorios para TRANSFERENCIA",
        });
      } else if (data.sucursalOrigenId === data.sucursalDestinoId) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "La sucursal de origen y destino deben ser distintas",
          path: ["sucursalDestinoId"],
        });
      }
    }
    if ((data.tipo === "ENTRADA" || data.tipo === "SALIDA" || data.tipo === "TRANSFERENCIA") && data.cantidad <= 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "La cantidad debe ser mayor a 0",
        path: ["cantidad"],
      });
    }
  });

export const listMovimientosQuery = paginationQuery.extend({
  productoId: z.string().optional(),
  sucursalId: z.string().optional(),
  tipo: tipoMovimientoEnum.optional(),
  desde: z.string().optional(),
  hasta: z.string().optional(),
});

export const stockQuery = paginationQuery.extend({
  sucursalId: z.string().optional(),
  q: z.string().trim().optional(),
});

export const idParam = z.object({ id: z.string().min(1) });

export type CreateMovimientoInput = z.infer<typeof createMovimientoSchema>;
