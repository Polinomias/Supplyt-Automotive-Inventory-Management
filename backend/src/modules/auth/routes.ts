import type { FastifyInstance } from "fastify";
import { authenticate } from "../../plugins/auth";
import { parse } from "../../shared/http";
import { bearerSecurity, jsonSchema } from "../../shared/openapi";
import {
  forgotPasswordSchema,
  loginSchema,
  refreshSchema,
  resetPasswordSchema,
} from "./schema";
import { authService } from "./service";

export async function authRoutes(app: FastifyInstance): Promise<void> {
  app.post(
    "/login",
    {
      schema: {
        tags: ["Auth"],
        summary: "Iniciar sesión (devuelve access + refresh token)",
        body: jsonSchema(loginSchema),
      },
    },
    async (request) => {
      const body = parse(loginSchema, request.body);
      return authService.login(body.email, body.password, request.ip);
    }
  );

  app.post(
    "/refresh",
    {
      schema: {
        tags: ["Auth"],
        summary: "Renovar el access token con el refresh token (rotación)",
        body: jsonSchema(refreshSchema),
      },
    },
    async (request) => {
      const body = parse(refreshSchema, request.body);
      return authService.refresh(body.refreshToken);
    }
  );

  app.post(
    "/logout",
    {
      schema: {
        tags: ["Auth"],
        summary: "Cerrar sesión (revoca el refresh token)",
        body: jsonSchema(refreshSchema),
      },
    },
    async (request) => {
      const body = parse(refreshSchema, request.body);
      return authService.logout(body.refreshToken);
    }
  );

  app.post(
    "/forgot-password",
    {
      schema: {
        tags: ["Auth"],
        summary: "Solicitar recuperación de contraseña (simulado)",
        body: jsonSchema(forgotPasswordSchema),
      },
    },
    async (request) => {
      const body = parse(forgotPasswordSchema, request.body);
      return authService.forgotPassword(body.email);
    }
  );

  app.post(
    "/reset-password",
    {
      schema: {
        tags: ["Auth"],
        summary: "Restablecer la contraseña con el token recibido",
        body: jsonSchema(resetPasswordSchema),
      },
    },
    async (request) => {
      const body = parse(resetPasswordSchema, request.body);
      return authService.resetPassword(body.token, body.password);
    }
  );

  app.get(
    "/me",
    {
      preHandler: [authenticate],
      schema: {
        tags: ["Auth"],
        summary: "Datos del usuario autenticado",
        security: bearerSecurity,
      },
    },
    async (request) => authService.me(request.user!.id)
  );
}
