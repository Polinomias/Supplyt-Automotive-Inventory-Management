# Supply API — Backend

API REST del sistema **Supply** de inventario y ventas para repuestos automotrices.
Construida con **Fastify + Prisma + Zod**, con autenticación JWT, RBAC, documentación
OpenAPI/Swagger y pruebas automatizadas de los flujos críticos.

- **Documentación interactiva (Swagger UI):** `http://localhost:4000/docs`
- **Especificación OpenAPI:** `http://localhost:4000/docs/json`
- **Base de la API:** `http://localhost:4000/api/v1`
- **Health:** `http://localhost:4000/health`

---

## Stack

| Área            | Tecnología                                          |
| --------------- | --------------------------------------------------- |
| Runtime         | Node.js ≥ 20 (probado con Node 24)                  |
| Lenguaje        | TypeScript (salida CommonJS)                        |
| Framework HTTP  | Fastify 5                                           |
| ORM / BD        | Prisma 6 — PostgreSQL (principal) / SQLite (alt.)   |
| Validación      | Zod (validación de entrada en cada controlador)     |
| Seguridad       | JWT (jsonwebtoken), bcryptjs, helmet, CORS, rate-limit |
| Documentación   | @fastify/swagger + swagger-ui (OpenAPI 3.0)         |
| PDF             | pdfkit (comprobantes)                               |
| Tests           | Vitest sobre SQLite                                 |

---

## Requisitos

- Node.js ≥ 20
- **pnpm** (`npm i -g pnpm`)
- Opcional: Docker (para PostgreSQL) — o usa el modo SQLite sin instalar nada.

---

## Instalación

```bash
cd backend
pnpm install
cp .env.example .env      # en Windows: copy .env.example .env
```

> En Windows/PowerShell, `pnpm approve-builds --all` si pnpm omite los scripts de
> instalación de Prisma/esbuild. Ya está reflejado en `pnpm-workspace.yaml`.

---

## Base de datos

### Opción A — PostgreSQL (recomendada)

```bash
docker compose up -d                 # levanta Postgres 16 en localhost:5432
pnpm prisma:generate                 # genera el cliente Prisma
pnpm db:migrate                      # aplica prisma/migrations (init)
pnpm seed                            # datos de ejemplo + usuarios demo
```

Si prefieres desarrollo con migraciones: `pnpm db:migrate:dev`.

### Opción B — SQLite (sin instalar nada)

```bash
pnpm setup:sqlite                    # genera cliente SQLite + crea dev.db + seed
pnpm dev:sqlite                      # arranca con DATABASE_URL=file:./dev.db
```

El esquema SQLite (`prisma/schema.sqlite.prisma`) es **generado** a partir de
`prisma/schema.prisma` con `pnpm gen:sqlite-schema`. No se edita a mano.

---

## Ejecutar

```bash
pnpm dev        # desarrollo con recarga (tsx watch) — http://localhost:4000
pnpm build      # compila a dist/
pnpm start      # ejecuta dist/server.js (producción)
```

---

## Scripts

| Script                       | Descripción                                                        |
| ---------------------------- | ------------------------------------------------------------------ |
| `pnpm dev`                   | Servidor en modo desarrollo (watch)                                |
| `pnpm dev:sqlite`            | Igual, pero forzando `DATABASE_URL=file:./dev.db`                  |
| `pnpm build` / `pnpm start`  | Compilar y ejecutar producción                                     |
| `pnpm typecheck`             | `tsc --noEmit`                                                     |
| `pnpm gen:sqlite-schema`     | Regenera `schema.sqlite.prisma` desde `schema.prisma`              |
| `pnpm prisma:generate`       | Regenera esquema SQLite + cliente Prisma (PostgreSQL)              |
| `pnpm db:migrate`            | Aplica migraciones (`prisma migrate deploy`)                       |
| `pnpm db:migrate:dev`        | Crea/aplica migraciones en desarrollo                              |
| `pnpm db:studio`             | Prisma Studio                                                      |
| `pnpm setup:sqlite`          | Cliente + `db push` + seed sobre SQLite                            |
| `pnpm seed`                  | Carga datos de ejemplo y usuarios demo                             |
| `pnpm test:prepare`          | Crea/resetea `prisma/test.db` para pruebas                         |
| `pnpm test`                  | Ejecuta los tests de flujos críticos                               |

---

## Usuarios demo (contraseña `supply2025`)

| Rol           | Email                  |
| ------------- | ---------------------- |
| Administrador | `admin@supply.com`     |
| Vendedor      | `vendedor@supply.com`  |
| Almacenista   | `almacen@supply.com`   |

Rol y permisos se definen en `src/config/permissions.ts` (matriz RBAC).

---

## Autenticación

1. `POST /api/v1/auth/login` con `{ email, password }` →
   `{ usuario, accessToken, refreshToken, tokenType, expiresIn }`.
2. Envía `Authorization: Bearer <accessToken>` en cada petición.
3. Renueva con `POST /api/v1/auth/refresh` (rotación de refresh token).
4. Cierra sesión con `POST /api/v1/auth/logout`.

La recuperación de contraseña está **simulada**: `POST /api/v1/auth/forgot-password`
devuelve el token en la respuesta en lugar de enviarlo por correo.

---

## Estructura del proyecto

```
backend/
├─ prisma/
│  ├─ schema.prisma              # fuente de verdad (PostgreSQL)
│  ├─ schema.sqlite.prisma       # generado (SQLite)
│  ├─ migrations/                # migración inicial (PostgreSQL)
│  └─ seed.ts                    # datos de ejemplo idempotentes
├─ scripts/
│  ├─ gen-sqlite-schema.js       # genera la variante SQLite
│  └─ dump-openapi.ts            # exporta la spec OpenAPI sin servidor
├─ src/
│  ├─ app.ts                     # construye Fastify (CORS, helmet, swagger, errores)
│  ├─ server.ts                  # arranque + apagado ordenado
│  ├─ routes/index.ts            # registro de módulos bajo /api/v1
│  ├─ config/                    # env (Zod) y permisos (RBAC)
│  ├─ plugins/                   # auth (JWT), swagger
│  ├─ shared/                    # errores, http, números, csv, openapi, stockOps, audit
│  ├─ db/prisma.ts               # cliente Prisma singleton
│  └─ modules/<recurso>/         # schema · repository · service · routes
└─ tests/critical-flows.test.ts  # login · venta+stock · anular · RBAC · comprobante
```

Cada módulo sigue una arquitectura por capas: **routes** (HTTP + Zod) →
**service** (reglas de negocio) → **repository** (Prisma).

---

## Pruebas

```bash
pnpm test:prepare   # crea prisma/test.db (SQLite) y genera el cliente SQLite
pnpm test           # ejecuta Vitest
# deja el cliente PostgreSQL restaurado:
pnpm prisma:generate
```

Cubren: login, creación de venta con descuento **atómico** de stock,
rechazo por stock insuficiente sin efectos parciales, anulación con reversión de
stock, RBAC y generación de comprobante (JSON y PDF).

---

## Documentación adicional

- [`docs/ENDPOINTS.md`](docs/ENDPOINTS.md) — listado de endpoints con ejemplos de request/response.
- [`docs/MODELO_DATOS.md`](docs/MODELO_DATOS.md) — modelo de datos (diagrama Mermaid).
- [`docs/INTEGRACION_FRONTEND.md`](docs/INTEGRACION_FRONTEND.md) — guía para conectar el frontend.

---

## Notas

- El puerto por defecto es **4000** (configurable con `PORT`). El frontend de Figma
  Make corre en otro puerto; añádelo a `CORS_ORIGINS` si es necesario.
- La validación de entrada se hace con **Zod**; los `schema` de Fastify se usan
  solo para documentar (el validador JSON Schema está desactivado).
- `Producto.stockTotal` es un campo denormalizado que se mantiene sincronizado con
  `ProductoSucursal` dentro de cada transacción (`src/shared/stockOps.ts`), lo que
  permite filtrar por estado de stock de forma portable entre PostgreSQL y SQLite.
