import { z } from "zod";
import { paginationQuery, optionalBoolean } from "../../shared/http";
import { ROLES } from "../../config/permissions";

export const rolEnum = z.enum(ROLES as [string, ...string[]]);

export const createUsuarioSchema = z.object({
  nombre: z.string().min(2, "El nombre es obligatorio"),
  email: z.string().email("Correo electrónico inválido"),
  password: z.string().min(6, "La contraseña debe tener al menos 6 caracteres"),
  rol: rolEnum.default("VENDEDOR"),
  activo: z.boolean().default(true),
  avatar: z.string().url().nullish(),
});

export const updateUsuarioSchema = createUsuarioSchema.partial();

export const listUsuariosQuery = paginationQuery.extend({
  q: z.string().trim().optional(),
  rol: rolEnum.optional(),
  activo: optionalBoolean,
});

export const idParam = z.object({ id: z.string().min(1) });

export type CreateUsuarioInput = z.infer<typeof createUsuarioSchema>;
export type UpdateUsuarioInput = z.infer<typeof updateUsuarioSchema>;
