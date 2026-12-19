import type { Prisma } from "@prisma/client";
import { prisma } from "../../db/prisma";

/** Campos públicos del usuario (nunca expone passwordHash). */
export const usuarioSelect = {
  id: true,
  nombre: true,
  email: true,
  rol: true,
  activo: true,
  avatar: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.UsuarioSelect;

export const usuarioRepository = {
  list: (where: Prisma.UsuarioWhereInput, skip: number, take: number, orderBy: Prisma.UsuarioOrderByWithRelationInput) =>
    Promise.all([
      prisma.usuario.findMany({ where, skip, take, orderBy, select: usuarioSelect }),
      prisma.usuario.count({ where }),
    ]),

  findById: (id: string) =>
    prisma.usuario.findUnique({ where: { id }, select: usuarioSelect }),

  findRawById: (id: string) => prisma.usuario.findUnique({ where: { id } }),

  findByEmail: (email: string) => prisma.usuario.findUnique({ where: { email } }),

  create: (data: Prisma.UsuarioCreateInput) =>
    prisma.usuario.create({ data, select: usuarioSelect }),

  update: (id: string, data: Prisma.UsuarioUpdateInput) =>
    prisma.usuario.update({ where: { id }, data, select: usuarioSelect }),

  remove: (id: string) =>
    prisma.usuario.delete({ where: { id }, select: usuarioSelect }),

  countAdmins: () =>
    prisma.usuario.count({ where: { rol: "ADMINISTRADOR", activo: true } }),
};
