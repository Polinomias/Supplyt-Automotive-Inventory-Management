import type { Prisma } from "@prisma/client";
import { prisma } from "../../db/prisma";
import { recordAudit } from "../../shared/audit";
import { notFound } from "../../shared/errors";
import { num } from "../../shared/numbers";
import { paginated, toSkipTake, type PaginationInput } from "../../shared/http";
import type { z } from "zod";
import { impuestoRepository as repo } from "./repository";
import { createImpuestoSchema, updateImpuestoSchema } from "./schema";

const SORTABLE = ["nombre", "porcentaje"];

type ImpuestoConRelaciones = Prisma.ImpuestoGetPayload<{
  include: { categorias: { include: { categoria: { select: { id: true; nombre: true } } } } };
}>;

function toDto(impuesto: ImpuestoConRelaciones) {
  return {
    id: impuesto.id,
    nombre: impuesto.nombre,
    porcentaje: num(impuesto.porcentaje),
    activo: impuesto.activo,
    categorias: impuesto.categorias.map((ic) => ic.categoria),
  };
}

export const impuestoService = {
  async list(query: PaginationInput & { q?: string; activo?: boolean }) {
    const where: Prisma.ImpuestoWhereInput = {};
    if (query.q) where.nombre = { contains: query.q };
    if (query.activo !== undefined) where.activo = query.activo;

    const { skip, take } = toSkipTake(query.page, query.pageSize);
    const [rows, total] = await repo.list(
      where,
      skip,
      take
    );
    return paginated(rows.map(toDto), total, query.page, query.pageSize);
  },

  async get(id: string) {
    const impuesto = await repo.findById(id);
    if (!impuesto) throw notFound("Impuesto no encontrado");
    return toDto(impuesto);
  },

  async create(input: z.infer<typeof createImpuestoSchema>, actorId?: string) {
    const impuesto = await repo.create({
      nombre: input.nombre,
      porcentaje: input.porcentaje,
      activo: input.activo,
      categorias: { create: input.categoriasIds.map((categoriaId) => ({ categoriaId })) },
    });
    await recordAudit(prisma, { usuarioId: actorId, accion: "CREAR", entidad: "Impuesto", entidadId: impuesto.id, datosDespues: toDto(impuesto) });
    return toDto(impuesto);
  },

  async update(id: string, input: z.infer<typeof updateImpuestoSchema>, actorId?: string) {
    const before = await repo.findById(id);
    if (!before) throw notFound("Impuesto no encontrado");

    const impuesto = await repo.update(id, {
      nombre: input.nombre,
      porcentaje: input.porcentaje,
      activo: input.activo,
      categorias:
        input.categoriasIds !== undefined
          ? {
              deleteMany: {},
              create: input.categoriasIds.map((categoriaId) => ({ categoriaId })),
            }
          : undefined,
    });
    await recordAudit(prisma, { usuarioId: actorId, accion: "ACTUALIZAR", entidad: "Impuesto", entidadId: id, datosAntes: toDto(before), datosDespues: toDto(impuesto) });
    return toDto(impuesto);
  },

  async remove(id: string, actorId?: string) {
    const impuesto = await repo.findById(id);
    if (!impuesto) throw notFound("Impuesto no encontrado");
    await repo.remove(id);
    await recordAudit(prisma, { usuarioId: actorId, accion: "ELIMINAR", entidad: "Impuesto", entidadId: id, datosAntes: toDto(impuesto) });
    return { id };
  },
};
