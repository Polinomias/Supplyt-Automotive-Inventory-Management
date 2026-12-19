import type { Prisma } from "@prisma/client";
import { prisma } from "../../db/prisma";
import { recordAudit } from "../../shared/audit";
import { hashPassword } from "../../shared/crypto";
import { badRequest, conflict, notFound } from "../../shared/errors";
import { orderByOf, paginated, toSkipTake, type PaginationInput } from "../../shared/http";
import { usuarioRepository as repo } from "./repository";
import type { CreateUsuarioInput, UpdateUsuarioInput } from "./schema";

const SORTABLE = ["createdAt", "nombre", "email", "rol"];

export const usuarioService = {
  async list(query: PaginationInput & { q?: string; rol?: string; activo?: boolean }) {
    const where: Prisma.UsuarioWhereInput = {};
    if (query.q) {
      where.OR = [
        { nombre: { contains: query.q } },
        { email: { contains: query.q } },
      ];
    }
    if (query.rol) where.rol = query.rol;
    if (query.activo !== undefined) where.activo = query.activo;

    const { skip, take } = toSkipTake(query.page, query.pageSize);
    const [data, total] = await repo.list(
      where,
      skip,
      take,
      orderByOf(query.sort, query.order, SORTABLE) as Prisma.UsuarioOrderByWithRelationInput
    );
    return paginated(data, total, query.page, query.pageSize);
  },

  async get(id: string) {
    const usuario = await repo.findById(id);
    if (!usuario) throw notFound("Usuario no encontrado");
    return usuario;
  },

  async create(input: CreateUsuarioInput, actorId?: string, ip?: string) {
    const email = input.email.trim().toLowerCase();
    if (await repo.findByEmail(email)) {
      throw conflict("Ya existe un usuario con ese correo electrónico");
    }
    const passwordHash = await hashPassword(input.password);
    const usuario = await repo.create({
      nombre: input.nombre,
      email,
      passwordHash,
      rol: input.rol,
      activo: input.activo,
      avatar: input.avatar ?? null,
    });
    await recordAudit(prisma, {
      usuarioId: actorId,
      accion: "CREAR",
      entidad: "Usuario",
      entidadId: usuario.id,
      datosDespues: usuario,
      ip,
    });
    return usuario;
  },

  async update(id: string, input: UpdateUsuarioInput, actorId?: string, ip?: string) {
    const before = await repo.findById(id);
    if (!before) throw notFound("Usuario no encontrado");

    if (input.email) {
      const email = input.email.trim().toLowerCase();
      const existing = await repo.findByEmail(email);
      if (existing && existing.id !== id) {
        throw conflict("Ya existe un usuario con ese correo electrónico");
      }
      input.email = email;
    }

    const data: Prisma.UsuarioUpdateInput = {
      nombre: input.nombre,
      email: input.email,
      rol: input.rol,
      activo: input.activo,
      avatar: input.avatar,
    };
    if (input.password) data.passwordHash = await hashPassword(input.password);

    const usuario = await repo.update(id, data);
    await recordAudit(prisma, {
      usuarioId: actorId,
      accion: "ACTUALIZAR",
      entidad: "Usuario",
      entidadId: id,
      datosAntes: before,
      datosDespues: usuario,
      ip,
    });
    return usuario;
  },

  async remove(id: string, actorId?: string, ip?: string) {
    const usuario = await repo.findById(id);
    if (!usuario) throw notFound("Usuario no encontrado");
    if (actorId && actorId === id) {
      throw badRequest("No puedes eliminar tu propio usuario");
    }
    if (usuario.rol === "ADMINISTRADOR" && (await repo.countAdmins()) <= 1) {
      throw badRequest("No puedes eliminar al único administrador activo");
    }
    await repo.remove(id);
    await recordAudit(prisma, {
      usuarioId: actorId,
      accion: "ELIMINAR",
      entidad: "Usuario",
      entidadId: id,
      datosAntes: usuario,
      ip,
    });
    return { id };
  },
};
