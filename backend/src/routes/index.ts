import type { FastifyInstance } from "fastify";
import { authRoutes } from "../modules/auth/routes";
import { usuariosRoutes } from "../modules/usuarios/routes";
import { sucursalesRoutes } from "../modules/sucursales/routes";
import { catalogosRoutes } from "../modules/catalogos/routes";
import { productosRoutes } from "../modules/productos/routes";
import { inventarioRoutes } from "../modules/inventario/routes";
import { ventasRoutes } from "../modules/ventas/routes";
import { reportesRoutes } from "../modules/reportes/routes";
import { impuestosRoutes } from "../modules/impuestos/routes";
import { metodosPagoRoutes } from "../modules/metodos-pago/routes";
import { configuracionRoutes } from "../modules/configuracion/routes";
import { auditoriaRoutes } from "../modules/auditoria/routes";

/** Registra todos los módulos bajo el prefijo /api/v1. */
export async function registerRoutes(app: FastifyInstance): Promise<void> {
  await app.register(authRoutes, { prefix: "/auth" });
  await app.register(usuariosRoutes, { prefix: "/usuarios" });
  await app.register(sucursalesRoutes, { prefix: "/sucursales" });
  await app.register(catalogosRoutes, { prefix: "/catalogos" });
  await app.register(productosRoutes, { prefix: "/productos" });
  await app.register(inventarioRoutes, { prefix: "/inventario" });
  await app.register(ventasRoutes, { prefix: "/ventas" });
  await app.register(reportesRoutes, { prefix: "/reportes" });
  await app.register(impuestosRoutes, { prefix: "/impuestos" });
  await app.register(metodosPagoRoutes, { prefix: "/metodos-pago" });
  await app.register(configuracionRoutes, { prefix: "/configuracion" });
  await app.register(auditoriaRoutes, { prefix: "/auditoria" });
}
