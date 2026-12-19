import type { FastifyInstance } from "fastify";
import { authenticate, authorize } from "../../plugins/auth";
import { parse } from "../../shared/http";
import { bearerSecurity, jsonSchema } from "../../shared/openapi";
import {
  createMovimientoSchema,
  idParam,
  listMovimientosQuery,
  stockQuery,
} from "./schema";
import { inventarioService } from "./service";

export async function inventarioRoutes(app: FastifyInstance): Promise<void> {
  app.addHook("preHandler", authenticate);

  app.get(
    "/stock",
    {
      preHandler: [authorize("inventario:leer")],
      schema: {
        tags: ["Inventario"],
        summary: "Stock por producto y sucursal",
        security: bearerSecurity,
      },
    },
    async (request) => inventarioService.stock(parse(stockQuery, request.query))
  );

  app.get(
    "/movimientos",
    {
      preHandler: [authorize("inventario:leer")],
      schema: {
        tags: ["Inventario"],
        summary:
          "Historial de movimientos (filtros: productoId, sucursalId, tipo, desde, hasta)",
        security: bearerSecurity,
      },
    },
    async (request) =>
      inventarioService.listMovimientos(parse(listMovimientosQuery, request.query))
  );

  app.get(
    "/movimientos/:id",
    {
      preHandler: [authorize("inventario:leer")],
      schema: {
        tags: ["Inventario"],
        summary: "Detalle de un movimiento",
        security: bearerSecurity,
      },
    },
    async (request) => {
      const { id } = parse(idParam, request.params);
      return inventarioService.get(id);
    }
  );

  app.post(
    "/movimientos",
    {
      preHandler: [authorize("inventario:escribir")],
      schema: {
        tags: ["Inventario"],
        summary: "Registrar movimiento (ENTRADA | SALIDA | AJUSTE | TRANSFERENCIA)",
        security: bearerSecurity,
        body: jsonSchema(createMovimientoSchema),
      },
    },
    async (request, reply) => {
      const body = parse(createMovimientoSchema, request.body);
      const movimiento = await inventarioService.crearMovimiento(
        body,
        request.user!.id,
        request.ip
      );
      return reply.status(201).send(movimiento);
    }
  );
}
