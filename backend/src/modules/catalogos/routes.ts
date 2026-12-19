import type { FastifyInstance } from "fastify";
import { authenticate, authorize } from "../../plugins/auth";
import { parse } from "../../shared/http";
import { bearerSecurity, jsonSchema } from "../../shared/openapi";
import {
  createCategoriaSchema,
  createMarcaSchema,
  createModeloSchema,
  idParam,
  listCatalogoQuery,
  updateCategoriaSchema,
  updateMarcaSchema,
  updateModeloSchema,
} from "./schema";
import { categoriaService, marcaService, modeloService } from "./service";

export async function catalogosRoutes(app: FastifyInstance): Promise<void> {
  app.addHook("preHandler", authenticate);

  // ── Categorías ──────────────────────────────────────────────
  app.get(
    "/categorias",
    { preHandler: [authorize("catalogos:leer")], schema: { tags: ["Catálogos"], summary: "Listar categorías", security: bearerSecurity } },
    async (request) => {
      const q = parse(listCatalogoQuery, request.query);
      return categoriaService.list(q.page, q.pageSize, q.q);
    }
  );

  app.post(
    "/categorias",
    { preHandler: [authorize("catalogos:escribir")], schema: { tags: ["Catálogos"], summary: "Crear categoría", security: bearerSecurity, body: jsonSchema(createCategoriaSchema) } },
    async (request, reply) => {
      const body = parse(createCategoriaSchema, request.body);
      return reply.status(201).send(await categoriaService.create(body, request.user!.id));
    }
  );

  app.patch(
    "/categorias/:id",
    { preHandler: [authorize("catalogos:escribir")], schema: { tags: ["Catálogos"], summary: "Actualizar categoría", security: bearerSecurity, body: jsonSchema(updateCategoriaSchema) } },
    async (request) => {
      const { id } = parse(idParam, request.params);
      return categoriaService.update(id, parse(updateCategoriaSchema, request.body), request.user!.id);
    }
  );

  app.delete(
    "/categorias/:id",
    { preHandler: [authorize("catalogos:escribir")], schema: { tags: ["Catálogos"], summary: "Eliminar categoría", security: bearerSecurity } },
    async (request) => {
      const { id } = parse(idParam, request.params);
      return categoriaService.remove(id, request.user!.id);
    }
  );

  // ── Marcas ──────────────────────────────────────────────────
  app.get(
    "/marcas",
    { preHandler: [authorize("catalogos:leer")], schema: { tags: ["Catálogos"], summary: "Listar marcas", security: bearerSecurity } },
    async (request) => {
      const q = parse(listCatalogoQuery, request.query);
      return marcaService.list(q.page, q.pageSize, q.q);
    }
  );

  app.post(
    "/marcas",
    { preHandler: [authorize("catalogos:escribir")], schema: { tags: ["Catálogos"], summary: "Crear marca", security: bearerSecurity, body: jsonSchema(createMarcaSchema) } },
    async (request, reply) => {
      const body = parse(createMarcaSchema, request.body);
      return reply.status(201).send(await marcaService.create(body, request.user!.id));
    }
  );

  app.patch(
    "/marcas/:id",
    { preHandler: [authorize("catalogos:escribir")], schema: { tags: ["Catálogos"], summary: "Actualizar marca", security: bearerSecurity, body: jsonSchema(updateMarcaSchema) } },
    async (request) => {
      const { id } = parse(idParam, request.params);
      return marcaService.update(id, parse(updateMarcaSchema, request.body), request.user!.id);
    }
  );

  app.delete(
    "/marcas/:id",
    { preHandler: [authorize("catalogos:escribir")], schema: { tags: ["Catálogos"], summary: "Eliminar marca", security: bearerSecurity } },
    async (request) => {
      const { id } = parse(idParam, request.params);
      return marcaService.remove(id, request.user!.id);
    }
  );

  // ── Modelos de vehículo ─────────────────────────────────────
  app.get(
    "/modelos",
    { preHandler: [authorize("catalogos:leer")], schema: { tags: ["Catálogos"], summary: "Listar modelos (filtro: marcaId)", security: bearerSecurity } },
    async (request) => {
      const q = parse(listCatalogoQuery, request.query);
      return modeloService.list(q.page, q.pageSize, q.q, q.marcaId);
    }
  );

  app.post(
    "/modelos",
    { preHandler: [authorize("catalogos:escribir")], schema: { tags: ["Catálogos"], summary: "Crear modelo", security: bearerSecurity, body: jsonSchema(createModeloSchema) } },
    async (request, reply) => {
      const body = parse(createModeloSchema, request.body);
      return reply.status(201).send(await modeloService.create(body, request.user!.id));
    }
  );

  app.patch(
    "/modelos/:id",
    { preHandler: [authorize("catalogos:escribir")], schema: { tags: ["Catálogos"], summary: "Actualizar modelo", security: bearerSecurity, body: jsonSchema(updateModeloSchema) } },
    async (request) => {
      const { id } = parse(idParam, request.params);
      return modeloService.update(id, parse(updateModeloSchema, request.body), request.user!.id);
    }
  );

  app.delete(
    "/modelos/:id",
    { preHandler: [authorize("catalogos:escribir")], schema: { tags: ["Catálogos"], summary: "Eliminar modelo", security: bearerSecurity } },
    async (request) => {
      const { id } = parse(idParam, request.params);
      return modeloService.remove(id, request.user!.id);
    }
  );
}
