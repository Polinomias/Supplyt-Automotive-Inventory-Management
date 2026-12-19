import { zodToJsonSchema } from "zod-to-json-schema";
import type { ZodTypeAny } from "zod";

/**
 * Convierte un esquema Zod a JSON Schema (OpenAPI 3) para documentar
 * rutas en Swagger. La validación real se hace con Zod.
 */
export function jsonSchema(schema: ZodTypeAny): Record<string, unknown> {
  // Se invoca con una firma relajada: los tipos genéricos de
  // `zod-to-json-schema` provocan "instantiation is excessively deep"
  // sobre esquemas Zod grandes.
  const toJson = zodToJsonSchema as unknown as (
    s: unknown,
    options?: unknown
  ) => unknown;
  const result = toJson(schema, {
    target: "openApi3",
    $refStrategy: "none",
  }) as Record<string, unknown>;
  delete result.$schema;
  return result;
}

/** Metadatos comunes de seguridad para Swagger. */
export const bearerSecurity = [{ bearerAuth: [] }];
