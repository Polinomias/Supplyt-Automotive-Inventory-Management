# Supply API — Endpoints

- **Base URL:** `/api/v1` (por defecto `http://localhost:4000/api/v1`)
- **Autenticación:** `Authorization: Bearer <accessToken>` (excepto `/auth/login`,
  `/auth/refresh`, `/auth/forgot-password`, `/auth/reset-password`).
- **Documentación interactiva:** `GET /docs` · **OpenAPI JSON:** `GET /docs/json`

## Convenciones

**Listados paginados** — respuesta uniforme:

```json
{
  "data": [ /* ... */ ],
  "meta": { "total": 42, "page": 1, "pageSize": 20, "totalPages": 3 }
}
```

Query params comunes: `page` (≥1), `pageSize` (1–200), `sort`, `order` (`asc|desc`).

**Errores** — formato uniforme:

```json
{ "error": { "code": "CONFLICT", "message": "Stock insuficiente...", "details": {} } }
```

Códigos: `BAD_REQUEST` (400), `UNAUTHORIZED` (401), `FORBIDDEN` (403),
`NOT_FOUND` (404), `CONFLICT` (409), `VALIDATION_ERROR` (422), `INTERNAL_ERROR` (500).

**Roles:** `ADMINISTRADOR`, `VENDEDOR`, `ALMACENISTA` (ver matriz en `GET /usuarios/permisos`).

---

## Sistema

| Método | Ruta      | Descripción                    | Permiso |
| ------ | --------- | ------------------------------ | ------- |
| GET    | `/health` | Estado del servicio            | público |

## Auth

| Método | Ruta                          | Descripción                                   | Permiso |
| ------ | ----------------------------- | --------------------------------------------- | ------- |
| POST   | `/auth/login`                 | Iniciar sesión (access + refresh)             | público |
| POST   | `/auth/refresh`               | Renovar access token (rotación de refresh)    | público |
| POST   | `/auth/logout`                | Cerrar sesión (revoca refresh)                | público |
| POST   | `/auth/forgot-password`       | Solicitar recuperación (simulada)             | público |
| POST   | `/auth/reset-password`        | Restablecer contraseña con token              | público |
| GET    | `/auth/me`                    | Usuario autenticado                           | autenticado |

### Ejemplo — Login

```http
POST /api/v1/auth/login
Content-Type: application/json

{ "email": "admin@supply.com", "password": "supply2025" }
```

```json
{
  "usuario": { "id": "usr-admin", "nombre": "Administrador", "email": "admin@supply.com", "rol": "ADMINISTRADOR", "activo": true, "avatar": null },
  "accessToken": "eyJhbGciOi...",
  "refreshToken": "6f1e...",
  "tokenType": "Bearer",
  "expiresIn": "15m"
}
```

## Usuarios

| Método | Ruta                     | Descripción                                   | Permiso             |
| ------ | ------------------------ | --------------------------------------------- | ------------------- |
| GET    | `/usuarios`              | Listar (filtros `q`, `rol`, `activo`)         | `usuarios:leer`     |
| GET    | `/usuarios/permisos`     | Matriz de permisos por rol                    | `usuarios:leer`     |
| GET    | `/usuarios/{id}`         | Detalle                                       | `usuarios:leer`     |
| POST   | `/usuarios`              | Crear                                         | `usuarios:escribir` |
| PATCH  | `/usuarios/{id}`         | Actualizar                                    | `usuarios:escribir` |
| DELETE | `/usuarios/{id}`         | Eliminar                                      | `usuarios:escribir` |

## Productos

| Método | Ruta                                           | Descripción                                                              | Permiso             |
| ------ | ---------------------------------------------- | ------------------------------------------------------------------------ | ------------------- |
| GET    | `/productos`                                   | Listar (`q`, `categoriaId`, `marcaId`, `sucursalId`, `estado`, `precioMin/Max`, `activo`) | `productos:leer` |
| GET    | `/productos/alertas`                           | Stock bajo y agotados                                                    | `productos:leer`    |
| GET    | `/productos/{id}`                              | Detalle (stock por sucursal + compatibilidad)                            | `productos:leer`    |
| POST   | `/productos`                                   | Crear (con `stockInicial` y `compatibilidadIds`)                         | `productos:escribir`|
| PATCH  | `/productos/{id}`                              | Actualizar                                                               | `productos:escribir`|
| DELETE | `/productos/{id}`                              | Eliminar (bloqueado si el producto tiene ventas)                         | `productos:escribir`|
| POST   | `/productos/{id}/compatibilidad`               | Agregar compatibilidad `{ modeloId }`                                    | `productos:escribir`|
| DELETE | `/productos/{id}/compatibilidad/{modeloId}`    | Quitar compatibilidad                                                    | `productos:escribir`|

`estado` ∈ `in_stock | low_stock | out_of_stock`.

### Ejemplo — Crear producto

```http
POST /api/v1/productos
Authorization: Bearer <token>
Content-Type: application/json

{
  "sku": "BRK-2048",
  "nombre": "Pastillas de freno cerámicas",
  "categoriaId": "cat-frenos",
  "marcaId": "marca-bosch",
  "precioCosto": 31.5,
  "precioVenta": 48.9,
  "stockMinimo": 8,
  "stockInicial": [{ "sucursalId": "suc-centro", "stock": 20 }],
  "compatibilidadIds": ["mod-corolla"]
}
```

## Catálogos

| Método | Ruta                        | Descripción                    | Permiso              |
| ------ | --------------------------- | ------------------------------ | -------------------- |
| GET/POST/PATCH/DELETE | `/catalogos/categorias[/{id}]` | CRUD de categorías | `catalogos:leer` / `catalogos:escribir` |
| GET/POST/PATCH/DELETE | `/catalogos/marcas[/{id}]`     | CRUD de marcas     | `catalogos:leer` / `catalogos:escribir` |
| GET/POST/PATCH/DELETE | `/catalogos/modelos[/{id}]`    | CRUD de modelos (filtro `marcaId`) | `catalogos:leer` / `catalogos:escribir` |

## Inventario

| Método | Ruta                          | Descripción                                                     | Permiso               |
| ------ | ----------------------------- | -------------------------------------------------------------- | --------------------- |
| GET    | `/inventario/stock`           | Stock por producto y sucursal (`sucursalId`, `q`)              | `inventario:leer`     |
| GET    | `/inventario/movimientos`     | Historial (`productoId`, `sucursalId`, `tipo`, `desde`, `hasta`) | `inventario:leer`   |
| GET    | `/inventario/movimientos/{id}`| Detalle de un movimiento                                       | `inventario:leer`     |
| POST   | `/inventario/movimientos`     | Registrar movimiento                                           | `inventario:escribir` |

### Ejemplo — Entrada / Transferencia

```http
POST /api/v1/inventario/movimientos
Authorization: Bearer <token>
Content-Type: application/json

# ENTRADA | SALIDA | AJUSTE
{ "productoId": "prod-1", "tipo": "ENTRADA", "cantidad": 20, "sucursalId": "suc-centro", "motivo": "Orden de compra OC-288" }

# TRANSFERENCIA
{ "productoId": "prod-1", "tipo": "TRANSFERENCIA", "cantidad": 5, "sucursalOrigenId": "suc-centro", "sucursalDestinoId": "suc-norte" }
```

## Ventas

| Método | Ruta                     | Descripción                                                             | Permiso          |
| ------ | ------------------------ | ----------------------------------------------------------------------- | ---------------- |
| GET    | `/ventas`                | Listar (`q`, `sucursalId`, `metodoPagoId`, `estado`, `desde`, `hasta`)   | `ventas:leer`    |
| GET    | `/ventas/{id}`           | Detalle con líneas                                                       | `ventas:leer`    |
| POST   | `/ventas`                | Registrar venta (descuenta stock de forma **atómica**)                   | `ventas:crear`   |
| POST   | `/ventas/{id}/anular`    | Anular venta (revierte stock) `{ motivo }`                              | `ventas:anular`  |
| GET    | `/ventas/{id}/comprobante` | Comprobante (`formato=json` o `formato=pdf`)                          | `ventas:leer`    |

### Ejemplo — Registrar venta

```http
POST /api/v1/ventas
Authorization: Bearer <token>
Content-Type: application/json

{
  "cliente": "Taller Los Andes",
  "sucursalId": "suc-centro",
  "metodoPagoId": "mp-efectivo",
  "moneda": "USD",
  "tasaCambio": 40,
  "descuento": 0,
  "items": [
    { "productoId": "prod-1", "cantidad": 2, "descuento": 0 }
  ]
}
```

```json
{
  "id": "cmv...",
  "folio": "V-1001",
  "fecha": "2026-10-14T21:33:52.000Z",
  "cliente": "Taller Los Andes",
  "estado": "COMPLETADA",
  "sucursal": { "id": "suc-centro", "nombre": "Sucursal Centro" },
  "usuario": { "id": "usr-admin", "nombre": "Administrador" },
  "metodoPago": { "id": "mp-efectivo", "nombre": "Efectivo USD", "moneda": "USD" },
  "moneda": "USD",
  "tasaCambio": 40,
  "subtotal": 97.8,
  "descuento": 0,
  "impuesto": 15.65,
  "total": 113.45,
  "totalBs": 4538,
  "items": [
    { "id": "det...", "productoId": "prod-1", "sku": "BRK-2048", "nombre": "Pastillas de freno cerámicas", "cantidad": 2, "precioUnitario": 48.9, "descuento": 0, "impuesto": 15.65, "total": 113.45 }
  ]
}
```

> Si no hay stock suficiente en la sucursal, responde **409** y no se crea la venta
> ni se modifica el inventario (todo o nada).

### Ejemplo — Anular

```http
POST /api/v1/ventas/{id}/anular
Authorization: Bearer <token>
Content-Type: application/json

{ "motivo": "Producto defectuoso devuelto por el cliente" }
```

## Reportes

| Método | Ruta                                | Descripción                                                     | Permiso         |
| ------ | ----------------------------------- | -------------------------------------------------------------- | --------------- |
| GET    | `/reportes/dashboard`               | Métricas (hoy, mes, alertas, serie 7 días, por categoría…)     | `reportes:leer` |
| GET    | `/reportes/ventas`                  | Ventas por periodo (`agrupar=dia\|semana\|mes`)                | `reportes:leer` |
| GET    | `/reportes/ventas-por-categoria`    | Ventas por categoría                                            | `reportes:leer` |
| GET    | `/reportes/ventas-por-sucursal`     | Ventas por sucursal                                             | `reportes:leer` |
| GET    | `/reportes/ventas-por-metodo-pago`  | Ventas por método de pago                                       | `reportes:leer` |
| GET    | `/reportes/productos-mas-vendidos`  | Top más vendidos (`limit`)                                      | `reportes:leer` |
| GET    | `/reportes/productos-menos-vendidos`| Top menos vendidos (`limit`)                                    | `reportes:leer` |
| GET    | `/reportes/ticket-promedio`         | Ticket promedio                                                 | `reportes:leer` |
| GET    | `/reportes/margen`                  | Margen estimado (usa costo actual — aproximación)               | `reportes:leer` |
| GET    | `/reportes/rotacion-inventario`     | Rotación (aprox.)                                               | `reportes:leer` |
| GET    | `/reportes/export.csv`              | Exportar `tipo=ventas\|productos\|inventario\|movimientos`      | `reportes:leer` |

Todos aceptan `desde` y `hasta` (ISO). Por defecto: últimos 30 días.

## Sucursales

| Método | Ruta              | Descripción                                    | Permiso                          |
| ------ | ----------------- | ---------------------------------------------- | -------------------------------- |
| GET    | `/sucursales`     | Listar (paginado)                              | `config:leer` o `inventario:leer`|
| GET    | `/sucursales/{id}`| Detalle con métricas                           | `config:leer` o `inventario:leer`|
| POST   | `/sucursales`     | Crear                                          | `config:escribir`                |
| PATCH  | `/sucursales/{id}`| Actualizar                                     | `config:escribir`                |
| DELETE | `/sucursales/{id}`| Eliminar                                       | `config:escribir`                |

## Impuestos

| Método | Ruta               | Descripción                        | Permiso           |
| ------ | ------------------ | ---------------------------------- | ----------------- |
| GET    | `/impuestos`       | Listar                             | `config:leer`     |
| GET    | `/impuestos/{id}`  | Detalle                            | `config:leer`     |
| POST   | `/impuestos`       | Crear                              | `config:escribir` |
| PATCH  | `/impuestos/{id}`  | Actualizar                         | `config:escribir` |
| DELETE | `/impuestos/{id}`  | Eliminar                           | `config:escribir` |

## Métodos de pago

| Método | Ruta                  | Descripción        | Permiso           |
| ------ | --------------------- | ------------------ | ----------------- |
| GET    | `/metodos-pago`       | Listar             | `config:leer`     |
| GET    | `/metodos-pago/{id}`  | Detalle            | `config:leer`     |
| POST   | `/metodos-pago`       | Crear              | `config:escribir` |
| PATCH  | `/metodos-pago/{id}`  | Actualizar         | `config:escribir` |
| DELETE | `/metodos-pago/{id}`  | Eliminar           | `config:escribir` |

## Configuración

| Método | Ruta                          | Descripción                        | Permiso           |
| ------ | ----------------------------- | ---------------------------------- | ----------------- |
| GET    | `/configuracion`              | Obtener configuración general      | `config:leer`     |
| PATCH  | `/configuracion`              | Actualizar configuración general   | `config:escribir` |
| PATCH  | `/configuracion/tasa-cambio`  | Actualizar solo la tasa de cambio  | `config:escribir` |

## Auditoría

| Método | Ruta                     | Descripción                                            | Permiso           |
| ------ | ------------------------ | ------------------------------------------------------ | ----------------- |
| GET    | `/auditoria`             | Listar (`usuarioId`, `entidad`, `accion`, `desde`, `hasta`) | `auditoria:leer` |
| GET    | `/auditoria/facetas`     | Valores distintos de acciones y entidades               | `auditoria:leer` |
| GET    | `/auditoria/{id}`        | Detalle                                                | `auditoria:leer` |

---

## Exportar la especificación

```bash
pnpm exec tsx scripts/dump-openapi.ts          # resumen legible
pnpm exec tsx scripts/dump-openapi.ts --json   # OpenAPI 3.0 completo
```
