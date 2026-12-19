import type { FastifyInstance } from "fastify";
import { authenticate, authorize } from "../../plugins/auth";
import { PERMISSION_DESCRIPTIONS, ROLE_PERMISSIONS } from "../../config/permissions";
import { parse } from "../../shared/http";
import { bearerSecurity, jsonSchema } from "../../shared/openapi";
import {
  createUsuarioSchema,
  idParam,
  listUsuariosQuery,
  updateUsuarioSchema,
} from "./schema";
import { usuarioService } from "./service";

export async function usuariosRoutes(app: FastifyInstance): Promise<void> {
  app.addHook("preHandler", authenticate);

  app.get(
    "/permisos",
    {
      preHandler: [authorize("usuarios:leer")],
      schema: { tags: ["Usuarios"], summary: "Matriz de permisos por rol", security: bearerSecurity },
    },
    async () => ({
      roles: ROLE_PERMISSIONS,
      descripciones: PERMISSION_DESCRIPTIONS,
    })
  );

  app.get(
    "/",
    {
      preHandler: [authorize("usuarios:leer")],
      schema: {
        tags: ["Usuarios"],
        summary: "Listar usuarios (paginado, filtros: q, rol, activo)",
        security: bearerSecurity,
      },
    },
    async (request) => {
      const query = parse(listUsuariosQuery, request.query);
      return usuarioService.list(query);
    }
  );

  app.get(
    "/:id",
    {
      preHandler: [authorize("usuarios:leer")],
      schema: { tags: ["Usuarios"], summary: "Obtener un usuario", security: bearerSecurity },
    },
    async (request) => {
      const { id } = parse(idParam, request.params);
      return usuarioService.get(id);
    }
  );

  app.post(
    "/",
    {
      preHandler: [authorize("usuarios:escribir")],
      schema: {
        tags: ["Usuarios"],
        summary: "Crear usuario",
        security: bearerSecurity,
        body: jsonSchema(createUsuarioSchema),
      },
    },
    async (request, reply) => {
      const body = parse(createUsuarioSchema, request.body);
      const usuario = await usuarioService.create(body, request.user!.id, request.ip);
      return reply.status(201).send(usuario);
    }
  );

  app.patch(
    "/:id",
    {
      preHandler: [authorize("usuarios:escribir")],
      schema: {
        tags: ["Usuarios"],
        summary: "Actualizar usuario",
        security: bearerSecurity,
        body: jsonSchema(updateUsuarioSchema),
      },
    },
    async (request) => {
      const { id } = parse(idParam, request.params);
      const body = parse(updateUsuarioSchema, request.body);
      return usuarioService.update(id, body, request.user!.id, request.ip);
    }
  );

  app.delete(
    "/:id",
    {
      preHandler: [authorize("usuarios:escribir")],
      schema: { tags: ["Usuarios"], summary: "Eliminar usuario", security: bearerSecurity },
    },
    async (request) => {
      const { id } = parse(idParam, request.params);
      return usuarioService.remove(id, request.user!.id, request.ip);
    }
  );
}
