import type { User } from "../types";

/** Correo de la cuenta principal (siempre disponible para iniciar sesión). */
export const ADMIN_EMAIL = "admin@supply.com";

/** Cuenta principal que se crea por defecto. */
export const DEFAULT_ADMIN: User = { id: "u1", name: "Admin", email: ADMIN_EMAIL, role: "Administrador", password: "supply2025" };

/** Base de usuarios inicial. */
export const DEFAULT_USERS: User[] = [DEFAULT_ADMIN];

/** ¿Es la cuenta principal? No se puede eliminar para no perder el acceso. */
export function isAdminAccount(user: User) {
  return user.email.trim().toLowerCase() === ADMIN_EMAIL;
}
