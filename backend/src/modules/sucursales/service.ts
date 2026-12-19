import type { Prisma, Sucursal } from "@prisma/client";
import { prisma } from "../../db/prisma";
import { recordAudit } from "../../shared/audit";
import { conflict, notFound } from "../../shared/errors";
import { num } from "../../shared/numbers";
import { orderByOf, paginated, toSkipTake, type PaginationInput } from "../../shared/http";
import { sucursalRepository as repo } from "./repository";
import type { z } from "zod";
import { createSucursalSchema, updateSucursalSchema } from "./schema";

const SORTABLE = ["nombre", "createdAt"];

interface SucursalStats {
  ventas: number;
  ventasCount: number;
  stock: number;
  productos: number;
}

function toDto(sucursal: Sucursal, stats: SucursalStats) {
  return {
    id: sucursal.id,
    nombre: sucursal.nombre,
    direccion: sucursal.direccion,
    encargado: sucursal.encargado,
    telefono: sucursal.telefono,
    activa: sucursal.activa,
    ventas: num(stats.ventas),
    ventasCount: stats.ventasCount,
    stock: stats.stock,
    productos: stats.productos,
  };
}

async function statsFor(sucursalId: string): Promise<SucursalStats> {
  const [stockAgg, ventasAgg, productos] = await Promise.all([
    repo.stockSum(sucursalId),
    repo.ventasStats(sucursalId),
    repo.countStockItems(sucursalId),
  ]);
  return {
    stock: stockAgg._sum.stock ?? 0,
    ventas: num(ventasAgg._sum.total),
    ventasCount: ventasAgg._count,
    productos,
  };
}

export const sucursalService = {
  async list(query: PaginationInput & { q?: string; activa?: boolean }) {
    const where: Prisma.SucursalWhereInput = {};
    if (query.q) {
      where.OR = [
        { nombre: { contains: query.q } },
        { direccion: { contains: query.q } },
      ];
    }
    if (query.activa !== undefined) where.activa = query.activa;

    const { skip, take } = toSkipTake(query.page, query.pageSize);
    const [rows, total] = await repo.list(
      where,
      skip,
      take,
      orderByOf(query.sort, query.order, SORTABLE) as Prisma.SucursalOrderByWithRelationInput
    );
    const data = await Promise.all(rows.map(async (s) => toDto(s, await statsFor(s.id))));
    return paginated(data, total, query.page, query.pageSize);
  },

  async get(id: string) {
    const sucursal = await repo.findById(id);
    if (!sucursal) throw notFound("Sucursal no encontrada");
    return toDto(sucursal, await statsFor(id));
  },

  async create(input: z.infer<typeof createSucursalSchema>, actorId?: string, ip?: string) {
    const sucursal = await repo.create({
      nombre: input.nombre,
      direccion: input.direccion,
      encargado: input.encargado ?? null,
      telefono: input.telefono ?? null,
      activa: input.activa,
    });
    await recordAudit(prisma, {
      usuarioId: actorId,
      accion: "CREAR",
      entidad: "Sucursal",
      entidadId: sucursal.id,
      datosDespues: sucursal,
      ip,
    });
    return toDto(sucursal, { ventas: 0, ventasCount: 0, stock: 0, productos: 0 });
  },

  async update(id: string, input: z.infer<typeof updateSucursalSchema>, actorId?: string, ip?: string) {
    const before = await repo.findById(id);
    if (!before) throw notFound("Sucursal no encontrada");
    const sucursal = await repo.update(id, {
      nombre: input.nombre,
      direccion: input.direccion,
      encargado: input.encargado,
      telefono: input.telefono,
      activa: input.activa,
    });
    await recordAudit(prisma, {
      usuarioId: actorId,
      accion: "ACTUALIZAR",
      entidad: "Sucursal",
      entidadId: id,
      datosAntes: before,
      datosDespues: sucursal,
      ip,
    });
    return toDto(sucursal, await statsFor(id));
  },

  async remove(id: string, actorId?: string, ip?: string) {
    const sucursal = await repo.findById(id);
    if (!sucursal) throw notFound("Sucursal no encontrada");
    const [ventas, stock] = await Promise.all([repo.countVentas(id), repo.stockSum(id)]);
    if (ventas > 0) throw conflict("No se puede eliminar: la sucursal tiene ventas registradas");
    if ((stock._sum.stock ?? 0) > 0) throw conflict("No se puede eliminar: la sucursal aún tiene stock");
    await repo.remove(id);
    await recordAudit(prisma, {
      usuarioId: actorId,
      accion: "ELIMINAR",
      entidad: "Sucursal",
      entidadId: id,
      datosAntes: sucursal,
      ip,
    });
    return { id };
  },
};
