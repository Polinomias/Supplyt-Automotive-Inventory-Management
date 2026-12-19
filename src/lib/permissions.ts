import type { Role } from "../types";

/**
 * Fuente única de verdad de lo que puede hacer cada rol.
 *
 * Antes la tabla de permisos solo se exhibía en Configuración y nada se
 * aplicaba: todos los roles podían agregar o eliminar productos. Ahora toda la
 * interfaz consulta este módulo (menú lateral, botones, secciones y páginas).
 */
export const ROLE_ABILITIES: Record<Role, {
  /** Ver el catálogo de repuestos y el inventario (solo lectura si no puede gestionar). */
  viewCatalog: boolean;
  /** Agregar, editar, eliminar, duplicar repuestos y ajustar existencias. */
  manageInventory: boolean;
  /** Registrar ventas y consultar su historial. */
  sell: boolean;
  /** Ganancias, análisis de ventas, impuestos y métodos de pago. */
  finance: boolean;
  /** Ajustes del sistema: sucursales, proveedores, usuarios y datos. */
  configure: boolean;
  /** Ver el historial de inventario: quién agregó o modificó cada repuesto. */
  viewHistory: boolean;
}> = {
  Administrador: { viewCatalog: true, manageInventory: true, sell: true, finance: true, configure: true, viewHistory: true },
  Almacenista: { viewCatalog: true, manageInventory: true, sell: false, finance: false, configure: false, viewHistory: false },
  Vendedor: { viewCatalog: true, manageInventory: false, sell: true, finance: false, configure: false, viewHistory: false },
};

export type Ability = keyof typeof ROLE_ABILITIES.Administrador;

/** ¿El rol tiene una capacidad concreta? */
export function can(role: Role, ability: Ability) {
  return ROLE_ABILITIES[role]?.[ability] ?? false;
}

/** Qué páginas puede ver cada rol dentro del menú lateral. */
export function canAccessPage(role: Role, page: string) {
  if (page === "Dashboard global" || page === "Configuración") return true;
  if (page === "Repuestos" || page === "Inventario") return can(role, "viewCatalog");
  if (page === "Proveedores") return can(role, "manageInventory");
  if (page === "Ventas") return can(role, "sell");
  if (page === "Ganancias" || page === "Análisis de ventas" || page === "Impuestos" || page === "Métodos de pago") return can(role, "finance");
  if (page === "Sucursales") return can(role, "configure");
  if (page === "Historial de inventario") return can(role, "viewHistory");
  return false;
}

/**
 * Secciones de Configuración visibles por rol. Todas menos "Mi perfil" son
 * administrativas: el resto de usuarios solo gestiona su propia cuenta.
 */
export function canAccessSettingsSection(role: Role, section: string) {
  if (section === "Mi perfil") return true;
  return can(role, "configure");
}
