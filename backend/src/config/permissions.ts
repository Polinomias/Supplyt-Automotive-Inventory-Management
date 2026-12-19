export type Role = "ADMINISTRADOR" | "VENDEDOR" | "ALMACENISTA";

export const ROLES: Role[] = ["ADMINISTRADOR", "VENDEDOR", "ALMACENISTA"];

export type Permission =
  | "usuarios:leer"
  | "usuarios:escribir"
  | "productos:leer"
  | "productos:escribir"
  | "catalogos:leer"
  | "catalogos:escribir"
  | "inventario:leer"
  | "inventario:escribir"
  | "ventas:leer"
  | "ventas:crear"
  | "ventas:anular"
  | "reportes:leer"
  | "config:leer"
  | "config:escribir"
  | "auditoria:leer";

/** Matriz de permisos por rol (RBAC). Un permiso se concede si está listado. */
export const ROLE_PERMISSIONS: Record<Role, Permission[]> = {
  ADMINISTRADOR: [
    "usuarios:leer",
    "usuarios:escribir",
    "productos:leer",
    "productos:escribir",
    "catalogos:leer",
    "catalogos:escribir",
    "inventario:leer",
    "inventario:escribir",
    "ventas:leer",
    "ventas:crear",
    "ventas:anular",
    "reportes:leer",
    "config:leer",
    "config:escribir",
    "auditoria:leer",
  ],
  VENDEDOR: [
    "productos:leer",
    "catalogos:leer",
    "inventario:leer",
    "ventas:leer",
    "ventas:crear",
    "reportes:leer",
    "config:leer",
  ],
  ALMACENISTA: [
    "productos:leer",
    "productos:escribir",
    "catalogos:leer",
    "catalogos:escribir",
    "inventario:leer",
    "inventario:escribir",
    "reportes:leer",
    "config:leer",
  ],
};

export function roleHasPermission(rol: Role, permission: Permission): boolean {
  return ROLE_PERMISSIONS[rol]?.includes(permission) ?? false;
}

/** Descripción legible de los permisos por rol (para documentación/endpoint). */
export const PERMISSION_DESCRIPTIONS: Record<Permission, string> = {
  "usuarios:leer": "Listar y ver usuarios",
  "usuarios:escribir": "Crear, editar y eliminar usuarios",
  "productos:leer": "Consultar el catálogo de productos",
  "productos:escribir": "Crear, editar y eliminar productos",
  "catalogos:leer": "Consultar categorías, marcas y modelos",
  "catalogos:escribir": "Gestionar categorías, marcas y modelos",
  "inventario:leer": "Consultar stock y movimientos",
  "inventario:escribir": "Registrar movimientos de inventario",
  "ventas:leer": "Consultar ventas",
  "ventas:crear": "Registrar ventas",
  "ventas:anular": "Anular ventas",
  "reportes:leer": "Consultar reportes y métricas",
  "config:leer": "Consultar configuración, impuestos y métodos de pago",
  "config:escribir": "Modificar configuración, impuestos y métodos de pago",
  "auditoria:leer": "Consultar el registro de auditoría",
};
