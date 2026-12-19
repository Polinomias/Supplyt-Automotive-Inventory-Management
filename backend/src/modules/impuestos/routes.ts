import type { FastifyInstance } from "fastify";
import { authenticate, authorize } from "../../plugins/auth";
import { parse } from "../../shared/http";
import { bearerSecurity, jsonSchema } from "../../shared/openapi";
import {
  createImpuestoSchema,
  idParam,
  listImpuestosQuery,
  updateImpuestoSchema,
} from "./schema";
import { impuestoService } from "./service";

export async function impuestosRoutes(app: FastifyInstance): Promise<void> {
  app.addHook("preHandler", authenticate);

  app.get(
    "/",
    { preHandler: [authorize("config:leer")], schema: { tags: ["Impuestos"], summary: "Listar impuestos", security: bearerSecurity } },
    async (request) => impuestoService.list(parse(listImpuestosQuery, request.query))
  );

  app.get(
    "/:id",
    { preHandler: [authorize("config:leer")], schema: { tags: ["Impuestos"], summary: "Obtener impuesto", security: bearerSecurity } },
    async (request) => {
      const { id } = parse(idParam, request.params);
      return impuestoService.get(id);
    }
  );

  app.post(
    "/",
    { preHandler: [authorize("config:escribir")], schema: { tags: ["Impuestos"], summary: "Crear impuesto", security: bearerSecurity, body: jsonSchema(createImpuestoSchema) } },
    async (request, reply) => {
      const body = parse(createImpuestoSchema, request.body);
      return reply.status(201).send(await impuestoService.create(body, request.user!.id));
    }
  );

  app.patch(
    "/:id",
    { preHandler: [authorize("config:escribir")], schema: { tags: ["Impuestos"], summary: "Actualizar impuesto", security: bearerSecurity, body: jsonSchema(updateImpuestoSchema) } },
    async (request) => {
      const { id } = parse(idParam, request.params);
      return impuestoService.update(id, parse(updateImpuestoSchema, request.body), request.user!.id);
    }
  );

  app.delete(
    "/:id",
    { preHandler: [authorize("config:escribir")], schema: { tags: ["Impuestos"], summary: "Eliminar impuesto", security: bearerSecurity } },
    async (request) => {
      const { id } = parse(idParam, request.params);
      return impuestoService.remove(id, request.user!.id);
    }
  );
}
