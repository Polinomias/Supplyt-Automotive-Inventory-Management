import type { Prisma } from "@prisma/client";
import { prisma } from "../../db/prisma";

const include = {
  usuario: { select: { id: true, nombre: true, email: true, rol: true } },
} satisfies Prisma.AuditoriaInclude;

export type AuditoriaConUsuario = Prisma.AuditoriaGetPayload<{ include: typeof include }>;

export const auditoriaRepository = {
  list: (where: Prisma.AuditoriaWhereInput, skip: number, take: number) =>
    Promise.all([
      prisma.auditoria.findMany({
        where,
        skip,
        take,
        orderBy: { createdAt: "desc" },
        include,
      }),
      prisma.auditoria.count({ where }),
    ]),

  findById: (id: string) =>
    prisma.auditoria.findUnique({ where: { id }, include }),

  /** Valores distintos para poblar filtros en el frontend. */
  async facetas() {
    const [acciones, entidades] = await Promise.all([
      prisma.auditoria.findMany({ distinct: ["accion"], select: { accion: true } }),
      prisma.auditoria.findMany({ distinct: ["entidad"], select: { entidad: true } }),
    ]);
    return {
      acciones: acciones.map((a) => a.accion).sort(),
      entidades: entidades.map((e) => e.entidad).sort(),
    };
  },
};
