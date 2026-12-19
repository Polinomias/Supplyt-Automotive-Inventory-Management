import type { Prisma } from "@prisma/client";
import { prisma } from "../../db/prisma";

export const sucursalRepository = {
  list: (
    where: Prisma.SucursalWhereInput,
    skip: number,
    take: number,
    orderBy: Prisma.SucursalOrderByWithRelationInput
  ) =>
    Promise.all([
      prisma.sucursal.findMany({ where, skip, take, orderBy }),
      prisma.sucursal.count({ where }),
    ]),

  findById: (id: string) => prisma.sucursal.findUnique({ where: { id } }),
  findByNombre: (nombre: string) => prisma.sucursal.findFirst({ where: { nombre } }),
  create: (data: Prisma.SucursalCreateInput) => prisma.sucursal.create({ data }),
  update: (id: string, data: Prisma.SucursalUpdateInput) =>
    prisma.sucursal.update({ where: { id }, data }),
  remove: (id: string) => prisma.sucursal.delete({ where: { id } }),

  stockSum: (sucursalId: string) =>
    prisma.productoSucursal.aggregate({ _sum: { stock: true }, where: { sucursalId } }),

  ventasStats: (sucursalId: string) =>
    prisma.venta.aggregate({
      _sum: { total: true },
      _count: true,
      where: { sucursalId, estado: { not: "ANULADA" } },
    }),

  countVentas: (sucursalId: string) => prisma.venta.count({ where: { sucursalId } }),
  countStockItems: (sucursalId: string) =>
    prisma.productoSucursal.count({ where: { sucursalId, stock: { gt: 0 } } }),
};
