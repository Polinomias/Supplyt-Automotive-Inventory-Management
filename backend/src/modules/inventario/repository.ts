import type { Prisma } from "@prisma/client";
import { prisma } from "../../db/prisma";

export const movimientoInclude = {
  producto: { select: { id: true, nombre: true, sku: true } },
  sucursalOrigen: { select: { id: true, nombre: true } },
  sucursalDestino: { select: { id: true, nombre: true } },
  usuario: { select: { id: true, nombre: true } },
} satisfies Prisma.MovimientoInventarioInclude;

export type MovimientoConRelaciones = Prisma.MovimientoInventarioGetPayload<{
  include: typeof movimientoInclude;
}>;

export const inventarioRepository = {
  listMovimientos: (
    where: Prisma.MovimientoInventarioWhereInput,
    skip: number,
    take: number
  ) =>
    Promise.all([
      prisma.movimientoInventario.findMany({
        where,
        skip,
        take,
        orderBy: { createdAt: "desc" },
        include: movimientoInclude,
      }),
      prisma.movimientoInventario.count({ where }),
    ]),

  createMovimiento: (
    tx: Prisma.TransactionClient,
    data: Prisma.MovimientoInventarioUncheckedCreateInput
  ) => tx.movimientoInventario.create({ data, include: movimientoInclude }),

  findProducto: (id: string) =>
    prisma.producto.findUnique({ where: { id }, select: { id: true, nombre: true, sku: true, activo: true } }),

  findSucursal: (id: string) =>
    prisma.sucursal.findUnique({ where: { id }, select: { id: true, nombre: true, activa: true } }),

  stockRows: (where: Prisma.ProductoSucursalWhereInput, skip: number, take: number) =>
    Promise.all([
      prisma.productoSucursal.findMany({
        where,
        skip,
        take,
        orderBy: { stock: "asc" },
        include: {
          producto: {
            select: { id: true, sku: true, nombre: true, stockMinimo: true, precioVenta: true, activo: true },
          },
          sucursal: { select: { id: true, nombre: true } },
        },
      }),
      prisma.productoSucursal.count({ where }),
    ]),
};
