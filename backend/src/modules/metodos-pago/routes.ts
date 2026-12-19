import type { FastifyInstance } from "fastify";
import { authenticate, authorize } from "../../plugins/auth";
import { parse } from "../../shared/http";
import { bearerSecurity, jsonSchema } from "../../shared/openapi";
import {
  createMetodoPagoSchema,
  idParam,
  listMetodosPagoQuery,
  updateMetodoPagoSchema,
} from "./schema";
import { metodoPagoService } from "./service";

export async function metodosPagoRoutes(app: FastifyInstance): Promise<void> {
  app.addHook("preHandler", authenticate);

  app.get(
    "/",
    { preHandler: [authorize("config:leer")], schema: { tags: ["Métodos de pago"], summary: "Listar métodos de pago", security: bearerSecurity } },
    async (request) => metodoPagoService.list(parse(listMetodosPagoQuery, request.query))
  );

  app.get(
    "/:id",
    { preHandler: [authorize("config:leer")], schema: { tags: ["Métodos de pago"], summary: "Obtener método de pago", security: bearerSecurity } },
    async (request) => {
      const { id } = parse(idParam, request.params);
      return metodoPagoService.get(id);
    }
  );

  app.post(
    "/",
    { preHandler: [authorize("config:escribir")], schema: { tags: ["Métodos de pago"], summary: "Crear método de pago", security: bearerSecurity, body: jsonSchema(createMetodoPagoSchema) } },
    async (request, reply) => {
      const body = parse(createMetodoPagoSchema, request.body);
      return reply.status(201).send(await metodoPagoService.create(body, request.user!.id));
    }
  );

  app.patch(
    "/:id",
    { preHandler: [authorize("config:escribir")], schema: { tags: ["Métodos de pago"], summary: "Actualizar método de pago", security: bearerSecurity, body: jsonSchema(updateMetodoPagoSchema) } },
    async (request) => {
      const { id } = parse(idParam, request.params);
      return metodoPagoService.update(id, parse(updateMetodoPagoSchema, request.body), request.user!.id);
    }
  );

  app.delete(
    "/:id",
    { preHandler: [authorize("config:escribir")], schema: { tags: ["Métodos de pago"], summary: "Eliminar método de pago", security: bearerSecurity } },
    async (request) => {
      const { id } = parse(idParam, request.params);
      return metodoPagoService.remove(id, request.user!.id);
    }
  );
}
