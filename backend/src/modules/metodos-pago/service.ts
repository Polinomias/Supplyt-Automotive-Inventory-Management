import type { Prisma } from "@prisma/client";
import { prisma } from "../../db/prisma";
import { recordAudit } from "../../shared/audit";
import { conflict, notFound } from "../../shared/errors";
import { paginated, toSkipTake, type PaginationInput } from "../../shared/http";
import type { z } from "zod";
import { metodoPagoRepository as repo } from "./repository";
import { createMetodoPagoSchema, updateMetodoPagoSchema } from "./schema";

export const metodoPagoService = {
  async list(query: PaginationInput & { q?: string; activo?: boolean }) {
    const where: Prisma.MetodoPagoWhereInput = {};
    if (query.q) where.nombre = { contains: query.q };
    if (query.activo !== undefined) where.activo = query.activo;

    const { skip, take } = toSkipTake(query.page, query.pageSize);
    const [data, total] = await repo.list(
      where,
      skip,
      take
    );
    return paginated(data, total, query.page, query.pageSize);
  },

  async get(id: string) {
    const metodo = await repo.findById(id);
    if (!metodo) throw notFound("Método de pago no encontrado");
    return metodo;
  },

  async create(input: z.infer<typeof createMetodoPagoSchema>, actorId?: string) {
    if (await repo.findByNombre(input.nombre)) {
      throw conflict("Ya existe un método de pago con ese nombre");
    }
    const metodo = await repo.create(input);
    await recordAudit(prisma, { usuarioId: actorId, accion: "CREAR", entidad: "MetodoPago", entidadId: metodo.id, datosDespues: metodo });
    return metodo;
  },

  async update(id: string, input: z.infer<typeof updateMetodoPagoSchema>, actorId?: string) {
    const before = await repo.findById(id);
    if (!before) throw notFound("Método de pago no encontrado");
    const metodo = await repo.update(id, input);
    await recordAudit(prisma, { usuarioId: actorId, accion: "ACTUALIZAR", entidad: "MetodoPago", entidadId: id, datosAntes: before, datosDespues: metodo });
    return metodo;
  },

  async remove(id: string, actorId?: string) {
    const metodo = await repo.findById(id);
    if (!metodo) throw notFound("Método de pago no encontrado");
    if ((await repo.countVentas(id)) > 0) {
      throw conflict("No se puede eliminar: hay ventas que usan este método de pago");
    }
    await repo.remove(id);
    await recordAudit(prisma, { usuarioId: actorId, accion: "ELIMINAR", entidad: "MetodoPago", entidadId: id, datosAntes: metodo });
    return { id };
  },
};
