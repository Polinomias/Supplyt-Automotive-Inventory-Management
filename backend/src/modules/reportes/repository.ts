import type { Prisma } from "@prisma/client";
import { prisma } from "../../db/prisma";

export const ventaReporteInclude = {
  sucursal: { select: { id: true, nombre: true } },
  metodoPago: { select: { id: true, nombre: true, moneda: true } },
  detalles: {
    include: {
      producto: {
        select: {
          id: true,
          nombre: true,
          sku: true,
          precioCosto: true,
          categoria: { select: { id: true, nombre: true } },
        },
      },
    },
  },
} satisfies Prisma.VentaInclude;

export type VentaReporte = Prisma.VentaGetPayload<{ include: typeof ventaReporteInclude }>;

export const reporteRepository = {
  ventasEnRango: (desde: Date, hasta: Date, estado?: string) =>
    prisma.venta.findMany({
      where: {
        fecha: { gte: desde, lte: hasta },
        ...(estado ? { estado } : { estado: { not: "ANULADA" } }),
      },
      include: ventaReporteInclude,
      orderBy: { fecha: "asc" },
    }),

  productosConDetalle: () =>
    prisma.producto.findMany({
      include: {
        categoria: { select: { nombre: true } },
        marca: { select: { nombre: true } },
      },
      orderBy: { nombre: "asc" },
    }),

  inventarioDetallado: () =>
    prisma.productoSucursal.findMany({
      include: {
        producto: { select: { sku: true, nombre: true, stockMinimo: true } },
        sucursal: { select: { nombre: true } },
      },
      orderBy: [{ sucursal: { nombre: "asc" } }, { producto: { nombre: "asc" } }],
    }),

  movimientosEnRango: (desde: Date, hasta: Date) =>
    prisma.movimientoInventario.findMany({
      where: { createdAt: { gte: desde, lte: hasta } },
      include: {
        producto: { select: { sku: true, nombre: true } },
        sucursalOrigen: { select: { nombre: true } },
        sucursalDestino: { select: { nombre: true } },
        usuario: { select: { nombre: true } },
      },
      orderBy: { createdAt: "desc" },
    }),

  conteoAlertas: async () => {
    const F = prisma.producto.fields;
    const [stockBajo, agotados] = await Promise.all([
      prisma.producto.count({ where: { stockTotal: { gt: 0, lte: F.stockMinimo } } }),
      prisma.producto.count({ where: { stockTotal: { lte: 0 } } }),
    ]);
    return { stockBajo, agotados };
  },

  inventarioTotal: async () => {
    const agg = await prisma.producto.aggregate({ _sum: { stockTotal: true } });
    return agg._sum.stockTotal ?? 0;
  },
};
