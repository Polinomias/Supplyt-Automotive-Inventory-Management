import type { Prisma } from "@prisma/client";
import { notFound } from "../../shared/errors";
import { paginated, toSkipTake } from "../../shared/http";
import { auditoriaRepository as repo, type AuditoriaConUsuario } from "./repository";
import type { ListAuditoriaQuery } from "./schema";

function parseJson(value: string | null): unknown {
  if (!value) return null;
  try {
    return JSON.parse(value);
  } catch {
    return value;
  }
}

function toDto(a: AuditoriaConUsuario) {
  return {
    id: a.id,
    fecha: a.createdAt,
    accion: a.accion,
    entidad: a.entidad,
    entidadId: a.entidadId,
    usuario: a.usuario,
    ip: a.ip,
    datosAntes: parseJson(a.datosAntes),
    datosDespues: parseJson(a.datosDespues),
  };
}

export const auditoriaService = {
  async list(query: ListAuditoriaQuery) {
    const where: Prisma.AuditoriaWhereInput = {};
    if (query.usuarioId) where.usuarioId = query.usuarioId;
    if (query.entidad) where.entidad = query.entidad;
    if (query.entidadId) where.entidadId = query.entidadId;
    if (query.accion) where.accion = query.accion;
    if (query.desde || query.hasta) {
      where.createdAt = {
        ...(query.desde ? { gte: new Date(query.desde) } : {}),
        ...(query.hasta ? { lte: new Date(query.hasta) } : {}),
      };
    }

    const { skip, take } = toSkipTake(query.page, query.pageSize);
    const [rows, total] = await repo.list(where, skip, take);
    return paginated(rows.map(toDto), total, query.page, query.pageSize);
  },

  async get(id: string) {
    const registro = await repo.findById(id);
    if (!registro) throw notFound("Registro de auditoría no encontrado");
    return toDto(registro);
  },

  async facetas() {
    return repo.facetas();
  },
};
