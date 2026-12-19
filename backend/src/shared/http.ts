import { z, type ZodTypeAny } from "zod";
import { unprocessable } from "./errors";

/** Valida `data` con un esquema Zod y devuelve el valor tipado o lanza 422. */
export function parse<T extends ZodTypeAny>(schema: T, data: unknown): z.infer<T> {
  const result = schema.safeParse(data);
  if (!result.success) {
    throw unprocessable("Datos de entrada inválidos", result.error.flatten());
  }
  return result.data as z.infer<T>;
}

/** Campos estándar de paginación / ordenamiento. */
export const paginationQuery = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(200).default(20),
  sort: z.string().optional(),
  order: z.enum(["asc", "desc"]).default("desc"),
});

export type PaginationInput = z.infer<typeof paginationQuery>;

/** "true" | "false" (query string) → boolean. */
export const booleanString = z.enum(["true", "false"]).transform((v) => v === "true");
export const optionalBoolean = booleanString.optional();

export interface PaginationMeta {
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export function buildMeta(total: number, page: number, pageSize: number): PaginationMeta {
  return {
    total,
    page,
    pageSize,
    totalPages: pageSize > 0 ? Math.ceil(total / pageSize) : 0,
  };
}

/** Envuelve una lista paginada en `{ data, meta }`. */
export function paginated<T>(data: T[], total: number, page: number, pageSize: number) {
  return { data, meta: buildMeta(total, page, pageSize) };
}

/** Convierte page/pageSize en skip/take de Prisma. */
export function toSkipTake(page: number, pageSize: number) {
  return { skip: (page - 1) * pageSize, take: pageSize };
}

/** Construye un objeto `orderBy` de Prisma validando el campo permitido. */
export function orderByOf(sort: string | undefined, order: "asc" | "desc", allowed: string[]) {
  const field = sort && allowed.includes(sort) ? sort : allowed[0];
  return { [field]: order } as Record<string, "asc" | "desc">;
}
