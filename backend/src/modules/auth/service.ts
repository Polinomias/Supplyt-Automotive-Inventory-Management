import type { Usuario } from "@prisma/client";
import { env } from "../../config/env";
import { prisma } from "../../db/prisma";
import { signAccessToken, signRefreshToken, verifyRefreshToken } from "../../plugins/auth";
import { recordAudit } from "../../shared/audit";
import { hashPassword, randomToken, sha256, verifyPassword } from "../../shared/crypto";
import { badRequest, unauthorized } from "../../shared/errors";
import { authRepository as repo } from "./repository";

const REFRESH_TTL_MS = env.JWT_REFRESH_EXPIRES_DAYS * 86400 * 1000;

function publicUser(usuario: Usuario) {
  return {
    id: usuario.id,
    nombre: usuario.nombre,
    email: usuario.email,
    rol: usuario.rol,
    activo: usuario.activo,
    avatar: usuario.avatar,
  };
}

async function issueTokens(usuario: Usuario) {
  const accessToken = signAccessToken({
    sub: usuario.id,
    email: usuario.email,
    nombre: usuario.nombre,
    rol: usuario.rol as never,
  });
  const refreshToken = signRefreshToken(usuario.id);
  await repo.createRefreshToken({
    usuarioId: usuario.id,
    tokenHash: sha256(refreshToken),
    expiresAt: new Date(Date.now() + REFRESH_TTL_MS),
  });
  return {
    accessToken,
    refreshToken,
    tokenType: "Bearer",
    expiresIn: env.JWT_ACCESS_EXPIRES,
  };
}

export const authService = {
  async login(email: string, password: string, ip?: string) {
    const usuario = await repo.findUsuarioByEmail(email.trim().toLowerCase());
    if (!usuario || !usuario.activo) throw unauthorized("Credenciales inválidas");

    const valid = await verifyPassword(password, usuario.passwordHash);
    if (!valid) throw unauthorized("Credenciales inválidas");

    const tokens = await issueTokens(usuario);
    await recordAudit(prisma, {
      usuarioId: usuario.id,
      accion: "LOGIN",
      entidad: "Usuario",
      entidadId: usuario.id,
      ip,
    });

    return { usuario: publicUser(usuario), ...tokens };
  },

  async refresh(refreshToken: string) {
    let sub: string;
    try {
      ({ sub } = verifyRefreshToken(refreshToken));
    } catch {
      throw unauthorized("Refresh token inválido o expirado");
    }

    const stored = await repo.findRefreshToken(sha256(refreshToken));
    if (!stored || stored.revokedAt || stored.expiresAt.getTime() < Date.now()) {
      throw unauthorized("La sesión expiró. Inicia sesión nuevamente");
    }

    const usuario = await repo.findUsuarioById(sub);
    if (!usuario || !usuario.activo) throw unauthorized("Usuario no válido");

    // Rotación: se revoca el refresh usado y se emite uno nuevo.
    await repo.revokeRefreshToken(stored.id);
    const tokens = await issueTokens(usuario);
    return { usuario: publicUser(usuario), ...tokens };
  },

  async logout(refreshToken: string) {
    const stored = await repo.findRefreshToken(sha256(refreshToken));
    if (stored && !stored.revokedAt) await repo.revokeRefreshToken(stored.id);
    return { message: "Sesión cerrada correctamente" };
  },

  /** Flujo de recuperación simulado: devuelve el token en la respuesta. */
  async forgotPassword(email: string) {
    const generic = {
      message: "Si el correo está registrado, recibirás instrucciones de recuperación.",
    };
    const usuario = await repo.findUsuarioByEmail(email.trim().toLowerCase());
    if (!usuario || !usuario.activo) return generic;

    const token = randomToken();
    await repo.createResetToken({
      usuarioId: usuario.id,
      tokenHash: sha256(token),
      expiresAt: new Date(Date.now() + 3600 * 1000),
    });
    await recordAudit(prisma, {
      usuarioId: usuario.id,
      accion: "SOLICITAR_RESET",
      entidad: "Usuario",
      entidadId: usuario.id,
    });

    return { ...generic, token, expiraEn: "1 hora", nota: "Flujo simulado: el token se devuelve aquí en lugar de enviarse por email." };
  },

  async resetPassword(token: string, password: string) {
    const stored = await repo.findResetToken(sha256(token));
    if (!stored || stored.usedAt || stored.expiresAt.getTime() < Date.now()) {
      throw badRequest("Token de recuperación inválido o expirado");
    }

    const passwordHash = await hashPassword(password);
    await prisma.$transaction(async (tx) => {
      await tx.usuario.update({ where: { id: stored.usuarioId }, data: { passwordHash } });
      await tx.resetToken.update({ where: { id: stored.id }, data: { usedAt: new Date() } });
      await tx.refreshToken.updateMany({
        where: { usuarioId: stored.usuarioId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      await recordAudit(tx, {
        usuarioId: stored.usuarioId,
        accion: "RESET_PASSWORD",
        entidad: "Usuario",
        entidadId: stored.usuarioId,
      });
    });

    return { message: "Contraseña actualizada correctamente" };
  },

  async me(usuarioId: string) {
    const usuario = await repo.findUsuarioById(usuarioId);
    if (!usuario) throw unauthorized("Usuario no encontrado");
    return publicUser(usuario);
  },
};
