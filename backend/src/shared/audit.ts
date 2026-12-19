import type { Prisma, PrismaClient } from "@prisma/client";

export type Db = PrismaClient | Prisma.TransactionClient;

export interface AuditInput {
  usuarioId?: string | null;
  accion: string;
  entidad: string;
  entidadId?: string | null;
  datosAntes?: unknown;
  datosDespues?: unknown;
  ip?: string | null;
}

/** Registra una acción en la tabla de auditoría. */
export async function recordAudit(db: Db, input: AuditInput): Promise<void> {
  await db.auditoria.create({
    data: {
      usuarioId: input.usuarioId ?? null,
      accion: input.accion,
      entidad: input.entidad,
      entidadId: input.entidadId ?? null,
      datosAntes: input.datosAntes === undefined ? null : JSON.stringify(input.datosAntes),
      datosDespues: input.datosDespues === undefined ? null : JSON.stringify(input.datosDespues),
      ip: input.ip ?? null,
    },
  });
}
