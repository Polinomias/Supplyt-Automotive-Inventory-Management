import type { Prisma } from "@prisma/client";
import { prisma } from "../../db/prisma";

export const metodoPagoRepository = {
  list: (where: Prisma.MetodoPagoWhereInput, skip: number, take: number) =>
    Promise.all([
      prisma.metodoPago.findMany({ where, skip, take, orderBy: { nombre: "asc" } }),
      prisma.metodoPago.count({ where }),
    ]),
  findById: (id: string) => prisma.metodoPago.findUnique({ where: { id } }),
  findByNombre: (nombre: string) => prisma.metodoPago.findUnique({ where: { nombre } }),
  create: (data: Prisma.MetodoPagoCreateInput) => prisma.metodoPago.create({ data }),
  update: (id: string, data: Prisma.MetodoPagoUpdateInput) =>
    prisma.metodoPago.update({ where: { id }, data }),
  remove: (id: string) => prisma.metodoPago.delete({ where: { id } }),
  countVentas: (id: string) => prisma.venta.count({ where: { metodoPagoId: id } }),
};
