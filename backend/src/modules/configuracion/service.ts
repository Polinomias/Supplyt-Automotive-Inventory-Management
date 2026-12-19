import { prisma } from "../../db/prisma";
import { recordAudit } from "../../shared/audit";
import { num } from "../../shared/numbers";
import { configuracionRepository as repo } from "./repository";
import type { UpdateConfiguracionInput } from "./schema";

function toDto(c: {
  id: string;
  empresaNombre: string;
  rif: string | null;
  direccion: string | null;
  telefono: string | null;
  monedaBase: string;
  tasaCambio: unknown;
  umbralStockMinimo: number;
  updatedAt: Date;
}) {
  return {
    id: c.id,
    empresaNombre: c.empresaNombre,
    rif: c.rif,
    direccion: c.direccion,
    telefono: c.telefono,
    monedaBase: c.monedaBase,
    tasaCambio: num(c.tasaCambio, 4),
    umbralStockMinimo: c.umbralStockMinimo,
    updatedAt: c.updatedAt,
  };
}

export const configuracionService = {
  async get() {
    return toDto(await repo.get());
  },

  async update(input: UpdateConfiguracionInput, actorId?: string) {
    const before = await repo.get();
    const updated = await repo.update(input);
    await recordAudit(prisma, {
      usuarioId: actorId,
      accion: "ACTUALIZAR",
      entidad: "Configuracion",
      entidadId: updated.id,
      datosAntes: toDto(before),
      datosDespues: toDto(updated),
    });
    return toDto(updated);
  },
};
