import type { FastifyInstance } from "fastify";
import { authenticate, authorize } from "../../plugins/auth";
import { parse } from "../../shared/http";
import { bearerSecurity, jsonSchema } from "../../shared/openapi";
import {
  compatibilidadBody,
  createProductoSchema,
  idParam,
  listProductosQuery,
  twoIdParam,
  updateProductoSchema,
} from "./schema";
import { productoService } from "./service";

export async function productosRoutes(app: FastifyInstance): Promise<void> {
  app.addHook("preHandler", authenticate);

  app.get(
    "/",
    {
      preHandler: [authorize("productos:leer")],
      schema: {
        tags: ["Productos"],
        summary: "Listar productos (filtros: q, categoriaId, marcaId, sucursalId, estado, precioMin/Max)",
        security: bearerSecurity,
      },
    },
    async (request) => productoService.list(parse(listProductosQuery, request.query))
  );

  app.get(
    "/alertas",
    {
      preHandler: [authorize("productos:leer")],
      schema: { tags: ["Productos"], summary: "Alertas: stock bajo y productos agotados", security: bearerSecurity },
    },
    async () => productoService.alertas()
  );

  app.get(
    "/:id",
    {
      preHandler: [authorize("productos:leer")],
      schema: { tags: ["Productos"], summary: "Obtener producto (stock por sucursal y compatibilidad)", security: bearerSecurity },
    },
    async (request) => {
      const { id } = parse(idParam, request.params);
      return productoService.get(id);
    }
  );

  app.post(
    "/",
    {
      preHandler: [authorize("productos:escribir")],
      schema: { tags: ["Productos"], summary: "Crear producto (con stock inicial y compatibilidad)", security: bearerSecurity, body: jsonSchema(createProductoSchema) },
    },
    async (request, reply) => {
      const body = parse(createProductoSchema, request.body);
      return reply.status(201).send(await productoService.create(body, request.user!.id));
    }
  );

  app.patch(
    "/:id",
    {
      preHandler: [authorize("productos:escribir")],
      schema: { tags: ["Productos"], summary: "Actualizar producto", security: bearerSecurity, body: jsonSchema(updateProductoSchema) },
    },
    async (request) => {
      const { id } = parse(idParam, request.params);
      return productoService.update(id, parse(updateProductoSchema, request.body), request.user!.id);
    }
  );

  app.delete(
    "/:id",
    {
      preHandler: [authorize("productos:escribir")],
      schema: { tags: ["Productos"], summary: "Eliminar producto", security: bearerSecurity },
    },
    async (request) => {
      const { id } = parse(idParam, request.params);
      return productoService.remove(id, request.user!.id);
    }
  );

  app.post(
    "/:id/compatibilidad",
    {
      preHandler: [authorize("productos:escribir")],
      schema: { tags: ["Productos"], summary: "Agregar compatibilidad (modelo de vehículo)", security: bearerSecurity, body: jsonSchema(compatibilidadBody) },
    },
    async (request) => {
      const { id } = parse(idParam, request.params);
      const body = parse(compatibilidadBody, request.body);
      return productoService.addCompatibilidad(id, body.modeloId, request.user!.id);
    }
  );

  app.delete(
    "/:id/compatibilidad/:modeloId",
    {
      preHandler: [authorize("productos:escribir")],
      schema: { tags: ["Productos"], summary: "Quitar compatibilidad", security: bearerSecurity },
    },
    async (request) => {
      const { id, modeloId } = parse(twoIdParam, request.params);
      return productoService.removeCompatibilidad(id, modeloId, request.user!.id);
    }
  );
}
