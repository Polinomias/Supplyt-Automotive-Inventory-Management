import type { Prisma } from "@prisma/client";
import { prisma } from "../../db/prisma";
import { num } from "../../shared/numbers";

export const ventaInclude = {
  sucursal: { select: { id: true, nombre: true } },
  usuario: { select: { id: true, nombre: true } },
  metodoPago: { select: { id: true, nombre: true, moneda: true } },
  detalles: {
    include: { producto: { select: { id: true, sku: true, nombre: true } } },
    orderBy: { id: "asc" },
  },
} satisfies Prisma.VentaInclude;

export type VentaConRelaciones = Prisma.VentaGetPayload<{ include: typeof ventaInclude }>;

export const productoVentaSelect = {
  id: true,
  sku: true,
  nombre: true,
  precioVenta: true,
  categoriaId: true,
  activo: true,
  stockMinimo: true,
} satisfies Prisma.ProductoSelect;

export type ProductoVenta = Prisma.ProductoGetPayload<{ select: typeof productoVentaSelect }>;

export const ventaRepository = {
  list: (where: Prisma.VentaWhereInput, skip: number, take: number) =>
    Promise.all([
      prisma.venta.findMany({
        where,
        skip,
        take,
        orderBy: { fecha: "desc" },
        include: ventaInclude,
      }),
      prisma.venta.count({ where }),
    ]),

  findById: (id: string) =>
    prisma.venta.findUnique({ where: { id }, include: ventaInclude }),

  findProductos: (ids: string[]) =>
    prisma.producto.findMany({ where: { id: { in: ids } }, select: productoVentaSelect }),

  findMetodoPago: (id: string) => prisma.metodoPago.findUnique({ where: { id } }),
  findSucursal: (id: string) => prisma.sucursal.findUnique({ where: { id } }),

  /** Mapa categoriaId → porcentaje de impuesto activo. */
  async taxByCategoria(): Promise<Map<string, number>> {
    const rows = await prisma.impuestoCategoria.findMany({ include: { impuesto: true } });
    const map = new Map<string, number>();
    for (const row of rows) {
      if (row.impuesto.activo) map.set(row.categoriaId, num(row.impuesto.porcentaje));
    }
    return map;
  },

  countVentas: () => prisma.venta.count(),

  createVenta: (tx: Prisma.TransactionClient, data: Prisma.VentaUncheckedCreateInput) =>
    tx.venta.create({ data }),

  createDetalles: (
    tx: Prisma.TransactionClient,
    data: Prisma.VentaDetalleCreateManyInput[]
  ) => tx.ventaDetalle.createMany({ data }),

  updateAnulada: (tx: Prisma.TransactionClient, id: string, data: Prisma.VentaUpdateInput) =>
    tx.venta.update({ where: { id }, data, include: ventaInclude }),
};
