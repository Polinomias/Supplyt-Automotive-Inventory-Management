import type { FastifyInstance } from "fastify";
import { authenticate, authorize } from "../../plugins/auth";
import { parse } from "../../shared/http";
import { bearerSecurity, jsonSchema } from "../../shared/openapi";
import { generarComprobantePdf } from "./comprobante";
import {
  anularVentaSchema,
  comprobanteQuery,
  createVentaSchema,
  idParam,
  listVentasQuery,
} from "./schema";
import { ventaService } from "./service";

export async function ventasRoutes(app: FastifyInstance): Promise<void> {
  app.addHook("preHandler", authenticate);

  app.get(
    "/",
    {
      preHandler: [authorize("ventas:leer")],
      schema: {
        tags: ["Ventas"],
        summary: "Listar ventas (filtros: q, sucursalId, metodoPagoId, estado, desde, hasta)",
        security: bearerSecurity,
      },
    },
    async (request) => ventaService.list(parse(listVentasQuery, request.query))
  );

  app.get(
    "/:id",
    {
      preHandler: [authorize("ventas:leer")],
      schema: { tags: ["Ventas"], summary: "Obtener una venta con sus líneas", security: bearerSecurity },
    },
    async (request) => {
      const { id } = parse(idParam, request.params);
      return ventaService.get(id);
    }
  );

  app.post(
    "/",
    {
      preHandler: [authorize("ventas:crear")],
      schema: {
        tags: ["Ventas"],
        summary: "Registrar venta (descuenta stock de forma atómica)",
        security: bearerSecurity,
        body: jsonSchema(createVentaSchema),
      },
    },
    async (request, reply) => {
      const body = parse(createVentaSchema, request.body);
      const venta = await ventaService.crear(body, request.user!.id, request.ip);
      return reply.status(201).send(venta);
    }
  );

  app.post(
    "/:id/anular",
    {
      preHandler: [authorize("ventas:anular")],
      schema: {
        tags: ["Ventas"],
        summary: "Anular venta (revierte el stock)",
        security: bearerSecurity,
        body: jsonSchema(anularVentaSchema),
      },
    },
    async (request) => {
      const { id } = parse(idParam, request.params);
      const { motivo } = parse(anularVentaSchema, request.body);
      return ventaService.anular(id, motivo, request.user!.id, request.ip);
    }
  );

  app.get(
    "/:id/comprobante",
    {
      preHandler: [authorize("ventas:leer")],
      schema: {
        tags: ["Ventas"],
        summary: "Comprobante de la venta (formato=json | pdf)",
        security: bearerSecurity,
      },
    },
    async (request, reply) => {
      const { id } = parse(idParam, request.params);
      const { formato } = parse(comprobanteQuery, request.query);
      const data = await ventaService.comprobante(id);

      if (formato === "pdf") {
        const pdf = await generarComprobantePdf(data);
        return reply
          .header("Content-Type", "application/pdf")
          .header(
            "Content-Disposition",
            `inline; filename="comprobante-${data.comprobante.folio}.pdf"`
          )
          .send(pdf);
      }
      return data;
    }
  );
}
