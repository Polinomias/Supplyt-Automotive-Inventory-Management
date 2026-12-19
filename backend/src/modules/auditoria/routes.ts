import type { FastifyInstance } from "fastify";
import { authenticate, authorize } from "../../plugins/auth";
import { parse } from "../../shared/http";
import { bearerSecurity } from "../../shared/openapi";
import { idParam, listAuditoriaQuery } from "./schema";
import { auditoriaService } from "./service";

export async function auditoriaRoutes(app: FastifyInstance): Promise<void> {
  app.addHook("preHandler", authenticate);

  app.get(
    "/",
    {
      preHandler: [authorize("auditoria:leer")],
      schema: {
        tags: ["Auditoría"],
        summary: "Listar registros de auditoría (filtros: usuarioId, entidad, accion, desde, hasta)",
        security: bearerSecurity,
      },
    },
    async (request) => auditoriaService.list(parse(listAuditoriaQuery, request.query))
  );

  app.get(
    "/facetas",
    {
      preHandler: [authorize("auditoria:leer")],
      schema: { tags: ["Auditoría"], summary: "Valores distintos de acciones y entidades", security: bearerSecurity },
    },
    async () => auditoriaService.facetas()
  );

  app.get(
    "/:id",
    {
      preHandler: [authorize("auditoria:leer")],
      schema: { tags: ["Auditoría"], summary: "Detalle de un registro de auditoría", security: bearerSecurity },
    },
    async (request) => {
      const { id } = parse(idParam, request.params);
      return auditoriaService.get(id);
    }
  );
}
