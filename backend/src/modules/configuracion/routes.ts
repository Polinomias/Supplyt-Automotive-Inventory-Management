import type { FastifyInstance } from "fastify";
import { authenticate, authorize } from "../../plugins/auth";
import { parse } from "../../shared/http";
import { bearerSecurity, jsonSchema } from "../../shared/openapi";
import { setTasaCambioSchema, updateConfiguracionSchema } from "./schema";
import { configuracionService } from "./service";

export async function configuracionRoutes(app: FastifyInstance): Promise<void> {
  app.addHook("preHandler", authenticate);

  app.get(
    "/",
    { preHandler: [authorize("config:leer")], schema: { tags: ["Configuración"], summary: "Obtener la configuración general", security: bearerSecurity } },
    async () => configuracionService.get()
  );

  app.patch(
    "/",
    { preHandler: [authorize("config:escribir")], schema: { tags: ["Configuración"], summary: "Actualizar la configuración general", security: bearerSecurity, body: jsonSchema(updateConfiguracionSchema) } },
    async (request) => {
      const body = parse(updateConfiguracionSchema, request.body);
      return configuracionService.update(body, request.user!.id);
    }
  );

  app.patch(
    "/tasa-cambio",
    { preHandler: [authorize("config:escribir")], schema: { tags: ["Configuración"], summary: "Actualizar solo la tasa de cambio", security: bearerSecurity, body: jsonSchema(setTasaCambioSchema) } },
    async (request) => {
      const body = parse(setTasaCambioSchema, request.body);
      return configuracionService.update({ tasaCambio: body.tasaCambio }, request.user!.id);
    }
  );
}
