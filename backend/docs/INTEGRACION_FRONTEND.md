# Guía de integración — Frontend ↔ Supply API

El frontend actual es una app **Vite + React 19 + Tailwind v4** (no Next.js) que
trabaja con datos mock en `src/mock/data.ts`. Esta guía explica cómo conectarla a
la API real sin reescribir la UI: se cambia la capa de servicios
(`src/services/api.ts`) y se añade un mapeador entre los nombres en inglés del
frontend y los nombres en español de la API.

---

## 1. Configurar la URL de la API

Añade a `.env.local` (raíz del frontend):

```bash
VITE_API_URL=http://localhost:4000/api/v1
```

> La API usa el puerto **4000** por defecto. El panel de vista previa corre en otro
> puerto; asegúrate de incluirlo en `CORS_ORIGINS` del backend (`.env`).

---

## 2. Cliente HTTP base

Crea `src/services/http.ts`:

```ts
const BASE_URL = import.meta.env.VITE_API_URL ?? "http://localhost:4000/api/v1";

let accessToken: string | null = localStorage.getItem("accessToken");
let refreshToken: string | null = localStorage.getItem("refreshToken");

export function setTokens(tokens: { accessToken: string; refreshToken: string } | null) {
  accessToken = tokens?.accessToken ?? null;
  refreshToken = tokens?.refreshToken ?? null;
  if (tokens) {
    localStorage.setItem("accessToken", tokens.accessToken);
    localStorage.setItem("refreshToken", tokens.refreshToken);
  } else {
    localStorage.removeItem("accessToken");
    localStorage.removeItem("refreshToken");
  }
}

export class ApiError extends Error {
  constructor(public status: number, public code: string, message: string, public details?: unknown) {
    super(message);
  }
}

async function refresh(): Promise<boolean> {
  if (!refreshToken) return false;
  const res = await fetch(`${BASE_URL}/auth/refresh`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ refreshToken }),
  });
  if (!res.ok) return false;
  const data = await res.json();
  setTokens(data);
  return true;
}

export async function request<T>(
  path: string,
  options: RequestInit & { auth?: boolean } = {},
  retry = true
): Promise<T> {
  const headers = new Headers(options.headers);
  headers.set("Content-Type", "application/json");
  if (accessToken) headers.set("Authorization", `Bearer ${accessToken}`);

  const res = await fetch(`${BASE_URL}${path}`, { ...options, headers });

  // Token expirado → intenta refrescar una vez y reintenta.
  if (res.status === 401 && retry && refreshToken) {
    if (await refresh()) return request<T>(path, options, false);
  }

  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new ApiError(
      res.status,
      body?.error?.code ?? "ERROR",
      body?.error?.message ?? "Error de red",
      body?.error?.details
    );
  }

  if (res.status === 204) return undefined as T;
  return res.json() as Promise<T>;
}
```

---

## 3. Reemplazar `src/services/api.ts`

El contrato que consumen los componentes se mantiene; solo cambia la implementación
y se mapea al español.

```ts
import type { Branch, PaymentMethod, Product, Sale, Tax } from "../types";
import { ApiError, request, setTokens } from "./http";

// ── Adaptadores API (español) → Frontend (inglés) ──────────────────
const mapProduct = (p: any): Product => ({
  id: p.id,
  sku: p.sku,
  name: p.nombre,
  category: p.categoria?.nombre ?? "",
  brand: p.marca?.nombre ?? "",
  compatibility: (p.compatibilidad ?? [])
    .map((c: any) => `${c.marca} ${c.modelo}`)
    .join(", "),
  price: Number(p.precioVenta),
  stock: p.stock ?? 0,
  minStock: p.stockMinimo,
  branch: p.sucursales?.[0]?.sucursal ?? "",
  status: p.estado ?? "in_stock",
  image: p.imagen ?? undefined,
});

const mapSale = (v: any): Sale => ({
  id: v.folio,
  date: new Date(v.fecha).toLocaleString("es-VE"),
  customer: v.cliente,
  branch: v.sucursal?.nombre ?? "",
  paymentMethod: v.metodoPago?.nombre ?? "",
  items: (v.items ?? []).map((i: any) => ({
    productId: i.productoId,
    name: i.nombre,
    quantity: i.cantidad,
    price: Number(i.precioUnitario),
  })),
  subtotal: Number(v.subtotal),
  tax: Number(v.impuesto),
  total: Number(v.total),
  status: v.estado === "ANULADA" ? "Anulada" : v.estado === "PENDIENTE" ? "Pendiente" : "Completada",
});

const mapBranch = (s: any): Branch => ({
  id: s.id,
  name: s.nombre,
  address: s.direccion,
  manager: s.encargado ?? "",
  phone: s.telefono ?? "",
  active: s.activa,
  sales: Number(s.ventas ?? 0),
  stock: Number(s.stock ?? 0),
});

const mapTax = (i: any): Tax => ({
  id: i.id,
  name: i.nombre,
  percentage: Number(i.porcentaje),
  categories: (i.categorias ?? []).map((c: any) => c.nombre),
  active: i.activo,
});

const mapPaymentMethod = (m: any): PaymentMethod => ({
  id: m.id,
  name: m.nombre,
  currency: m.moneda === "BS" ? "Bs." : "USD",
  active: m.activo,
});

// ── Servicios ──────────────────────────────────────────────────────
export const inventoryService = {
  async list(): Promise<Product[]> {
    const res = await request<{ data: any[] }>("/productos?pageSize=200");
    return res.data.map(mapProduct);
  },
  async save(product: Product): Promise<Product> {
    const body = {
      sku: product.sku,
      nombre: product.name,
      precioVenta: product.price,
      stockMinimo: product.minStock,
      imagen: product.image,
      // categoriaId / marcaId deben venir del catálogo (ver §4)
    };
    const saved = product.id
      ? await request<any>(`/productos/${product.id}`, { method: "PATCH", body: JSON.stringify(body) })
      : await request<any>("/productos", { method: "POST", body: JSON.stringify(body) });
    return mapProduct(saved);
  },
  async remove(id: string): Promise<{ id: string }> {
    await request(`/productos/${id}`, { method: "DELETE" });
    return { id };
  },
};

export const salesService = {
  async list(): Promise<Sale[]> {
    const res = await request<{ data: any[] }>("/ventas?pageSize=100");
    return res.data.map(mapSale);
  },
  async create(sale: Sale): Promise<Sale> {
    const created = await request<any>("/ventas", {
      method: "POST",
      body: JSON.stringify({
        cliente: sale.customer,
        sucursalId: (sale as any).sucursalId,
        metodoPagoId: (sale as any).metodoPagoId,
        items: sale.items.map((i) => ({ productoId: i.productId, cantidad: i.quantity })),
      }),
    });
    return mapSale(created);
  },
  async anular(id: string, motivo: string): Promise<Sale> {
    const v = await request<any>(`/ventas/${id}/anular`, {
      method: "POST",
      body: JSON.stringify({ motivo }),
    });
    return mapSale(v);
  },
  async comprobanteUrl(id: string, formato: "json" | "pdf" = "pdf"): Promise<string> {
    const base = import.meta.env.VITE_API_URL ?? "http://localhost:4000/api/v1";
    return `${base}/ventas/${id}/comprobante?formato=${formato}`;
  },
};

export const settingsService = {
  async branches(): Promise<Branch[]> {
    const res = await request<{ data: any[] }>("/sucursales?pageSize=100");
    return res.data.map(mapBranch);
  },
  async taxes(): Promise<Tax[]> {
    const res = await request<{ data: any[] }>("/impuestos");
    return res.data.map(mapTax);
  },
  async paymentMethods(): Promise<PaymentMethod[]> {
    const res = await request<{ data: any[] }>("/metodos-pago");
    return res.data.map(mapPaymentMethod);
  },
};

export const authService = {
  async login(email: string, password: string) {
    const data = await request<any>("/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    });
    setTokens(data);
    return {
      id: data.usuario.id,
      name: data.usuario.nombre,
      email: data.usuario.email,
      role: data.usuario.rol === "ADMINISTRADOR" ? "Administrador"
        : data.usuario.rol === "ALMACENISTA" ? "Almacenista"
        : "Vendedor",
    };
  },
  async logout() {
    await request("/auth/logout", { method: "POST" }).catch(() => undefined);
    setTokens(null);
  },
};

export const dashboardService = {
  async metrics() {
    return request<any>("/reportes/dashboard");
  },
};
```

> Los tipos del frontend son **en inglés**; la API responde en **español**. Toda la
> traducción vive en estos adaptadores, de modo que los componentes no cambian.

---

## 4. Puntos que requieren datos del catálogo

Los formularios necesitan **ids** del backend para `categoriaId`, `marcaId`,
`sucursalId` y `metodoPagoId`. Carga los catálogos al inicio:

| Selector        | Endpoint                    | Campo id       | Etiqueta  |
| --------------- | --------------------------- | -------------- | --------- |
| Categoría       | `GET /catalogos/categorias` | `id`           | `nombre`  |
| Marca           | `GET /catalogos/marcas`     | `id`           | `nombre`  |
| Modelo vehículo | `GET /catalogos/modelos`    | `id`           | `nombre`  |
| Sucursal        | `GET /sucursales`           | `id`           | `nombre`  |
| Método de pago  | `GET /metodos-pago`         | `id`           | `nombre`  |

La respuesta del backend es `{ data, meta }` en **todos** los listados paginados
(`/productos`, `/ventas`, `/sucursales`, `/catalogos/*`, `/impuestos`,
`/metodos-pago`). Usa `?pageSize=200` para traer catálogos completos.

---

## 5. Mapeo de tipos (resumen)

| Frontend (inglés)  | API (español)                | Notas                                             |
| ------------------ | ---------------------------- | ------------------------------------------------- |
| `Product`          | `Producto`                   | `name`↔`nombre`, `price`↔`precioVenta`             |
| `Product.stock`    | `Producto.stock`             | suma de `ProductoSucursal` (columna DB `stockTotal`) |
| `Product.minStock` | `Producto.stockMinimo`       |                                                   |
| `Product.status`   | `Producto.estado`            | `in_stock` / `low_stock` / `out_of_stock`          |
| `Product.category` | `Producto.categoria.nombre`  |                                                   |
| `Product.brand`    | `Producto.marca.nombre`      | puede ser null                                    |
| `Sale`             | `Venta`                      | `id`↔`folio`, `tax`↔`impuesto`                     |
| `Sale.date`        | `Venta.fecha`                | ISO 8601                                           |
| `Sale.status`      | `Venta.estado`              | `COMPLETADA`/`PENDIENTE`/`ANULADA`                 |
| `Branch`           | `Sucursal`                   | `active`↔`activa`, `manager`↔`encargado`           |
| `Tax`              | `Impuesto`                   | `percentage`↔`porcentaje`                          |
| `PaymentMethod`    | `MetodoPago`                 | `currency` `USD`/`Bs.` ↔ `moneda` `USD`/`BS`        |
| `User`             | `Usuario`                    | `role` en español en mayúsculas                    |

---

## 6. Datos que hoy son mock y que hay que cablear

| Componente / archivo           | Usa (mock)                                   | Reemplazar por                          |
| ------------------------------ | -------------------------------------------- | --------------------------------------- |
| `src/App.tsx`                  | `products`                                   | `inventoryService.list()`               |
| `src/components/Dashboard.tsx` | `categorySales`, `products`, `salesTrend`    | `GET /reportes/dashboard`               |
| `src/components/Modules.tsx`   | `branches`, `paymentMethods`, `products`, `sales`, `taxes`, `suppliers` | servicios de §3 + catálogos de §4 |
| `src/components/PartsCatalog.tsx` | `vehicleBrands`                           | `GET /catalogos/marcas` + `/catalogos/modelos` |
| `src/components/Login.tsx`     | `authService`                                | `authService` real de §3                |

> `suppliers` no existe en el backend (fuera del alcance). Se puede omitir o dejar
> como dato local hasta que se modele.

---

## 7. Notas de sesión y errores

- Guarda `accessToken`/`refreshToken` (p. ej. `localStorage`) y adjunta
  `Authorization: Bearer <accessToken>`; el cliente de §2 ya lo hace.
- Ante `401`, intenta `POST /auth/refresh` una vez y reintenta la petición.
- Errores del backend: `{ error: { code, message, details } }`. Muestra
  `error.message` (ya viene en español).
- Usuario demo: **`admin@supply.com` / `supply2025`**.
