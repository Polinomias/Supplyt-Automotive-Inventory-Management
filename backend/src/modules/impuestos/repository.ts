import type { Prisma } from "@prisma/client";
import { prisma } from "../../db/prisma";

const include = {
  categorias: { include: { categoria: { select: { id: true, nombre: true } } } },
} satisfies Prisma.ImpuestoInclude;

export const impuestoRepository = {
  list: (where: Prisma.ImpuestoWhereInput, skip: number, take: number) =>
    Promise.all([
      prisma.impuesto.findMany({ where, skip, take, orderBy: { nombre: "asc" }, include }),
      prisma.impuesto.count({ where }),
    ]),
  findById: (id: string) => prisma.impuesto.findUnique({ where: { id }, include }),
  create: (data: Prisma.ImpuestoCreateInput) => prisma.impuesto.create({ data, include }),
  update: (id: string, data: Prisma.ImpuestoUpdateInput) =>
    prisma.impuesto.update({ where: { id }, data, include }),
  remove: (id: string) => prisma.impuesto.delete({ where: { id } }),
};
