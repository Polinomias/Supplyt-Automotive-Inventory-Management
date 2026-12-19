import type { FastifyInstance } from "fastify";
import swagger from "@fastify/swagger";
import swaggerUi from "@fastify/swagger-ui";

/** Registra la documentación OpenAPI/Swagger en /docs. */
export async function registerSwagger(app: FastifyInstance): Promise<void> {
  await app.register(swagger, {
    openapi: {
      openapi: "3.0.3",
      info: {
        title: "Supply API",
        description:
          "API REST del sistema de inventario y ventas Supply (repuestos automotrices). " +
          "Autenticación por JWT (Bearer). Roles: ADMINISTRADOR, VENDEDOR, ALMACENISTA.",
        version: "1.0.0",
      },
      servers: [{ url: "/api/v1", description: "API v1" }],
      tags: [
        { name: "Auth", description: "Autenticación y sesiones" },
        { name: "Usuarios", description: "Gestión de usuarios y roles" },
        { name: "Productos", description: "Catálogo de productos y compatibilidad" },
        { name: "Catálogos", description: "Categorías, marcas y modelos de vehículo" },
        { name: "Inventario", description: "Stock por sucursal y movimientos" },
        { name: "Ventas", description: "Registro, anulación y comprobantes" },
        { name: "Reportes", description: "Métricas, analítica y exportación CSV" },
        { name: "Sucursales", description: "Gestión de sucursales" },
        { name: "Impuestos", description: "Gestión de impuestos" },
        { name: "Métodos de pago", description: "Gestión de métodos de pago" },
        { name: "Configuración", description: "Configuración general" },
        { name: "Auditoría", description: "Registro de acciones" },
        { name: "Sistema", description: "Estado del servicio" },
      ],
      components: {
        securitySchemes: {
          bearerAuth: {
            type: "http",
            scheme: "bearer",
            bearerFormat: "JWT",
          },
        },
      },
    },
  });

  await app.register(swaggerUi, {
    routePrefix: "/docs",
    uiConfig: { docExpansion: "list", deepLinking: true, persistAuthorization: true },
    staticCSP: true,
  });
}
