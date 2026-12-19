import type { Prisma } from "@prisma/client";
import { prisma } from "../../db/prisma";

export const productoInclude = {
  categoria: { select: { id: true, nombre: true } },
  marca: { select: { id: true, nombre: true } },
  stocks: { include: { sucursal: { select: { id: true, nombre: true } } } },
  compatibilidades: {
    include: { modelo: { include: { marca: { select: { id: true, nombre: true } } } } },
  },
} satisfies Prisma.ProductoInclude;

export type ProductoConRelaciones = Prisma.ProductoGetPayload<{ include: typeof productoInclude }>;

export const productoRepository = {
  list: (
    where: Prisma.ProductoWhereInput,
    skip: number,
    take: number,
    orderBy: Prisma.ProductoOrderByWithRelationInput
  ) =>
    Promise.all([
      prisma.producto.findMany({ where, skip, take, orderBy, include: productoInclude }),
      prisma.producto.count({ where }),
    ]),

  findById: (id: string) =>
    prisma.producto.findUnique({ where: { id }, include: productoInclude }),

  findBySku: (sku: string) => prisma.producto.findUnique({ where: { sku } }),

  create: (tx: Prisma.TransactionClient, data: Prisma.ProductoCreateInput) =>
    tx.producto.create({ data }),

  update: (id: string, data: Prisma.ProductoUpdateInput) =>
    prisma.producto.update({ where: { id }, data, include: productoInclude }),

  remove: (id: string) => prisma.producto.delete({ where: { id } }),

  countVentas: (id: string) => prisma.ventaDetalle.count({ where: { productoId: id } }),

  addCompatibilidad: (productoId: string, modeloId: string) =>
    prisma.productoCompatibilidad.create({ data: { productoId, modeloId } }),

  findCompatibilidad: (productoId: string, modeloId: string) =>
    prisma.productoCompatibilidad.findUnique({
      where: { productoId_modeloId: { productoId, modeloId } },
    }),

  removeCompatibilidad: (productoId: string, modeloId: string) =>
    prisma.productoCompatibilidad.delete({
      where: { productoId_modeloId: { productoId, modeloId } },
    }),
};
