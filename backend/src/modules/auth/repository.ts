import { prisma } from "../../db/prisma";

export const authRepository = {
  findUsuarioByEmail: (email: string) => prisma.usuario.findUnique({ where: { email } }),
  findUsuarioById: (id: string) => prisma.usuario.findUnique({ where: { id } }),

  createRefreshToken: (data: { usuarioId: string; tokenHash: string; expiresAt: Date }) =>
    prisma.refreshToken.create({ data }),

  findRefreshToken: (tokenHash: string) =>
    prisma.refreshToken.findUnique({ where: { tokenHash } }),

  revokeRefreshToken: (id: string) =>
    prisma.refreshToken.update({ where: { id }, data: { revokedAt: new Date() } }),

  createResetToken: (data: { usuarioId: string; tokenHash: string; expiresAt: Date }) =>
    prisma.resetToken.create({ data }),

  findResetToken: (tokenHash: string) =>
    prisma.resetToken.findUnique({ where: { tokenHash } }),
};
