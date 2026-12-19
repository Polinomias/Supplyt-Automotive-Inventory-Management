import type { FastifyInstance } from "fastify";
import { authenticate, authorize } from "../../plugins/auth";
import { parse } from "../../shared/http";
import { bearerSecurity, jsonSchema } from "../../shared/openapi";
import {
  createSucursalSchema,
  idParam,
  listSucursalesQuery,
  updateSucursalSchema,
} from "./schema";
import { sucursalService } from "./service";

export async function sucursalesRoutes(app: FastifyInstance): Promise<void> {
  app.addHook("preHandler", authenticate);

  app.get(
    "/",
    {
      preHandler: [authorize("config:leer", "inventario:leer")],
      schema: {
        tags: ["Sucursales"],
        summary: "Listar sucursales (paginado)",
        security: bearerSecurity,
      },
    },
    async (request) => sucursalService.list(parse(listSucursalesQuery, request.query))
  );

  app.get(
    "/:id",
    {
      preHandler: [authorize("config:leer", "inventario:leer")],
      schema: { tags: ["Sucursales"], summary: "Obtener sucursal con métricas", security: bearerSecurity },
    },
    async (request) => {
      const { id } = parse(idParam, request.params);
      return sucursalService.get(id);
    }
  );

  app.post(
    "/",
    {
      preHandler: [authorize("config:escribir")],
      schema: {
        tags: ["Sucursales"],
        summary: "Crear sucursal",
        security: bearerSecurity,
        body: jsonSchema(createSucursalSchema),
      },
    },
    async (request, reply) => {
      const body = parse(createSucursalSchema, request.body);
      const sucursal = await sucursalService.create(body, request.user!.id, request.ip);
      return reply.status(201).send(sucursal);
    }
  );

  app.patch(
    "/:id",
    {
      preHandler: [authorize("config:escribir")],
      schema: {
        tags: ["Sucursales"],
        summary: "Actualizar sucursal",
        security: bearerSecurity,
        body: jsonSchema(updateSucursalSchema),
      },
    },
    async (request) => {
      const { id } = parse(idParam, request.params);
      const body = parse(updateSucursalSchema, request.body);
      return sucursalService.update(id, body, request.user!.id, request.ip);
    }
  );

  app.delete(
    "/:id",
    {
      preHandler: [authorize("config:escribir")],
      schema: { tags: ["Sucursales"], summary: "Eliminar sucursal", security: bearerSecurity },
    },
    async (request) => {
      const { id } = parse(idParam, request.params);
      return sucursalService.remove(id, request.user!.id, request.ip);
    }
  );
}
