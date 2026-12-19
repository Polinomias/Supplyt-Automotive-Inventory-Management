import type { FastifyInstance } from "fastify";
import { authenticate, authorize } from "../../plugins/auth";
import { parse } from "../../shared/http";
import { bearerSecurity } from "../../shared/openapi";
import {
  agruparQuery,
  exportQuery,
  rangoQuery,
  topQuery,
} from "./schema";
import { reporteService } from "./service";

const leer = [authorize("reportes:leer")];

export async function reportesRoutes(app: FastifyInstance): Promise<void> {
  app.addHook("preHandler", authenticate);

  app.get(
    "/dashboard",
    {
      preHandler: leer,
      schema: { tags: ["Reportes"], summary: "Métricas del dashboard (hoy, mes, alertas, series)", security: bearerSecurity },
    },
    async () => reporteService.dashboard()
  );

  app.get(
    "/ventas",
    {
      preHandler: leer,
      schema: { tags: ["Reportes"], summary: "Ventas por periodo (agrupar=dia|semana|mes)", security: bearerSecurity },
    },
    async (request) => reporteService.ventasPorPeriodo(parse(agruparQuery, request.query))
  );

  app.get(
    "/ventas-por-categoria",
    {
      preHandler: leer,
      schema: { tags: ["Reportes"], summary: "Ventas agrupadas por categoría", security: bearerSecurity },
    },
    async (request) => reporteService.ventasPorCategoria(parse(rangoQuery, request.query))
  );

  app.get(
    "/ventas-por-sucursal",
    {
      preHandler: leer,
      schema: { tags: ["Reportes"], summary: "Ventas agrupadas por sucursal", security: bearerSecurity },
    },
    async (request) => reporteService.ventasPorSucursal(parse(rangoQuery, request.query))
  );

  app.get(
    "/ventas-por-metodo-pago",
    {
      preHandler: leer,
      schema: { tags: ["Reportes"], summary: "Ventas agrupadas por método de pago", security: bearerSecurity },
    },
    async (request) => reporteService.ventasPorMetodoPago(parse(rangoQuery, request.query))
  );

  app.get(
    "/productos-mas-vendidos",
    {
      preHandler: leer,
      schema: { tags: ["Reportes"], summary: "Productos más vendidos", security: bearerSecurity },
    },
    async (request) => reporteService.productosMasVendidos(parse(topQuery, request.query))
  );

  app.get(
    "/productos-menos-vendidos",
    {
      preHandler: leer,
      schema: { tags: ["Reportes"], summary: "Productos menos vendidos", security: bearerSecurity },
    },
    async (request) => reporteService.productosMenosVendidos(parse(topQuery, request.query))
  );

  app.get(
    "/ticket-promedio",
    {
      preHandler: leer,
      schema: { tags: ["Reportes"], summary: "Ticket promedio", security: bearerSecurity },
    },
    async (request) => reporteService.ticketPromedio(parse(rangoQuery, request.query))
  );

  app.get(
    "/margen",
    {
      preHandler: leer,
      schema: { tags: ["Reportes"], summary: "Margen estimado", security: bearerSecurity },
    },
    async (request) => reporteService.margenEstimado(parse(rangoQuery, request.query))
  );

  app.get(
    "/rotacion-inventario",
    {
      preHandler: leer,
      schema: { tags: ["Reportes"], summary: "Rotación de inventario (aprox.)", security: bearerSecurity },
    },
    async (request) => reporteService.rotacionInventario(parse(rangoQuery, request.query))
  );

  app.get(
    "/export.csv",
    {
      preHandler: leer,
      schema: {
        tags: ["Reportes"],
        summary: "Exportar a CSV (tipo=ventas|productos|inventario|movimientos)",
        security: bearerSecurity,
      },
    },
    async (request, reply) => {
      const query = parse(exportQuery, request.query);
      const { filename, csv } = await reporteService.exportarCsv(query);
      return reply
        .header("Content-Type", "text/csv; charset=utf-8")
        .header("Content-Disposition", `attachment; filename="${filename}"`)
        .send(csv);
    }
  );
}
