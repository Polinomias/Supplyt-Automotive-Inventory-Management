import { z } from "zod";
import { paginationQuery } from "../../shared/http";

export const listAuditoriaQuery = paginationQuery.extend({
  usuarioId: z.string().optional(),
  entidad: z.string().optional(),
  entidadId: z.string().optional(),
  accion: z.string().optional(),
  desde: z.string().optional(),
  hasta: z.string().optional(),
});

export const idParam = z.object({ id: z.string().min(1) });

export type ListAuditoriaQuery = z.infer<typeof listAuditoriaQuery>;
