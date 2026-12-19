import type { FastifyReply, FastifyRequest, preHandlerHookHandler } from "fastify";
import jwt from "jsonwebtoken";
import { env, parseDuration } from "../config/env";
import { roleHasPermission, type Permission, type Role } from "../config/permissions";
import { forbidden, unauthorized } from "../shared/errors";

export interface AccessPayload {
  sub: string;
  email: string;
  nombre: string;
  rol: Role;
}

export function signAccessToken(payload: AccessPayload): string {
  return jwt.sign(
    { email: payload.email, nombre: payload.nombre, rol: payload.rol },
    env.JWT_ACCESS_SECRET,
    { subject: payload.sub, expiresIn: parseDuration(env.JWT_ACCESS_EXPIRES) }
  );
}

export function signRefreshToken(usuarioId: string): string {
  return jwt.sign({ type: "refresh" }, env.JWT_REFRESH_SECRET, {
    subject: usuarioId,
    expiresIn: env.JWT_REFRESH_EXPIRES_DAYS * 86400,
  });
}

export function verifyRefreshToken(token: string): { sub: string } {
  const payload = jwt.verify(token, env.JWT_REFRESH_SECRET) as jwt.JwtPayload;
  if (payload.type !== "refresh" || !payload.sub) {
    throw unauthorized("Refresh token inválido");
  }
  return { sub: payload.sub };
}

/** preHandler: exige un access token válido y completa request.user. */
export const authenticate: preHandlerHookHandler = async (request: FastifyRequest) => {
  const header = request.headers.authorization;
  if (!header || !header.startsWith("Bearer ")) {
    throw unauthorized("Token de acceso requerido");
  }
  try {
    const payload = jwt.verify(header.slice(7), env.JWT_ACCESS_SECRET) as jwt.JwtPayload;
    if (!payload.sub) throw new Error("sin subject");
    request.user = {
      id: String(payload.sub),
      email: String(payload.email ?? ""),
      nombre: String(payload.nombre ?? ""),
      rol: payload.rol as Role,
    };
  } catch {
    throw unauthorized("Token inválido o expirado");
  }
};

/** preHandler: exige que el rol del usuario tenga al menos uno de los permisos. */
export function authorize(...permissions: Permission[]): preHandlerHookHandler {
  return async (request: FastifyRequest, _reply: FastifyReply) => {
    if (!request.user) throw unauthorized();
    const allowed = permissions.some((permission) =>
      roleHasPermission(request.user!.rol, permission)
    );
    if (!allowed) {
      throw forbidden(
        `El rol ${request.user.rol} no tiene permiso para esta acción (requiere: ${permissions.join(" o ")})`
      );
    }
  };
}
