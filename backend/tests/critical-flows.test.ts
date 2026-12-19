/**
 * Tests de flujos críticos de Supply API (sobre SQLite):
 *   · login
 *   · crear venta + descuento atómico de stock
 *   · rechazo por stock insuficiente (sin efectos parciales)
 *   · anulación de venta + reversión de stock
 *   · RBAC por rol
 *   · comprobante (JSON y PDF)
 *
 * Preparación: `pnpm run test:prepare` (crea prisma/test.db).
 * Ejecución:   `pnpm test`
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { FastifyInstance } from "fastify";
import { buildApp } from "../src/app";
import { prisma } from "../src/db/prisma";
import { seed } from "../prisma/seed";

const SUCURSAL = "suc-centro";
const PRODUCTO = "prod-1"; // Precio 48.9, IVA 16%, categoría Frenos
const METODO = "mp-efectivo";

let app: FastifyInstance;
let adminToken: string;
let vendedorToken: string;

async function login(email: string, password = "supply2025"): Promise<string> {
  const res = await app.inject({
    method: "POST",
    url: "/api/v1/auth/login",
    payload: { email, password },
  });
  expect(res.statusCode).toBe(200);
  return res.json().accessToken as string;
}

function auth(token: string) {
  return { authorization: `Bearer ${token}` };
}

async function stockEnSucursal(productoId: string, sucursalId: string): Promise<number> {
  const row = await prisma.productoSucursal.findUnique({
    where: { productoId_sucursalId: { productoId, sucursalId } },
  });
  return row?.stock ?? 0;
}

async function stockTotal(productoId: string): Promise<number> {
  const producto = await prisma.producto.findUnique({ where: { id: productoId } });
  return producto?.stockTotal ?? 0;
}

beforeAll(async () => {
  app = await buildApp();
  await app.ready();
  await seed();

  adminToken = await login("admin@supply.com");
  vendedorToken = await login("vendedor@supply.com");
});

afterAll(async () => {
  await app.close();
  await prisma.$disconnect();
});

describe("Autenticación", () => {
  it("rechaza credenciales inválidas", async () => {
    const res = await app.inject({
      method: "POST",
      url: "/api/v1/auth/login",
      payload: { email: "admin@supply.com", password: "incorrecta" },
    });
    expect(res.statusCode).toBe(401);
    expect(res.json().error.code).toBe("UNAUTHORIZED");
  });

  it("protege rutas sin token", async () => {
    const res = await app.inject({ method: "GET", url: "/api/v1/ventas" });
    expect(res.statusCode).toBe(401);
  });

  it("devuelve el usuario autenticado en /auth/me", async () => {
    const res = await app.inject({
      method: "GET",
      url: "/api/v1/auth/me",
      headers: auth(adminToken),
    });
    expect(res.statusCode).toBe(200);
    expect(res.json().email).toBe("admin@supply.com");
    expect(res.json().rol).toBe("ADMINISTRADOR");
  });
});

describe("Ventas: creación con descuento atómico de stock", () => {
  it("registra la venta y descuenta el stock de la sucursal y el total", async () => {
    const stockAntes = await stockEnSucursal(PRODUCTO, SUCURSAL);
    const totalAntes = await stockTotal(PRODUCTO);

    const res = await app.inject({
      method: "POST",
      url: "/api/v1/ventas",
      headers: auth(adminToken),
      payload: {
        cliente: "Taller Los Andes",
        sucursalId: SUCURSAL,
        metodoPagoId: METODO,
        moneda: "USD",
        items: [{ productoId: PRODUCTO, cantidad: 2 }],
      },
    });

    expect(res.statusCode).toBe(201);
    const venta = res.json();

    // Cálculo: 48.9 * 2 = 97.8 ; IVA 16% = 15.65 ; total = 113.45
    expect(venta.subtotal).toBeCloseTo(97.8, 2);
    expect(venta.impuesto).toBeCloseTo(15.65, 2);
    expect(venta.total).toBeCloseTo(113.45, 2);
    expect(venta.estado).toBe("COMPLETADA");
    expect(venta.folio).toMatch(/^V-\d+$/);
    expect(venta.items).toHaveLength(1);
    expect(venta.items[0].cantidad).toBe(2);

    expect(await stockEnSucursal(PRODUCTO, SUCURSAL)).toBe(stockAntes - 2);
    expect(await stockTotal(PRODUCTO)).toBe(totalAntes - 2);

    // Se registra un movimiento de inventario de tipo SALIDA.
    const movimiento = await prisma.movimientoInventario.findFirst({
      where: { productoId: PRODUCTO, referencia: venta.folio, tipo: "SALIDA" },
    });
    expect(movimiento).not.toBeNull();
    expect(movimiento?.cantidad).toBe(2);
  });

  it("rechaza la venta por stock insuficiente sin efectos parciales (atomicidad)", async () => {
    const ventasAntes = await prisma.venta.count();
    const stockAntes = await stockEnSucursal(PRODUCTO, SUCURSAL);

    const res = await app.inject({
      method: "POST",
      url: "/api/v1/ventas",
      headers: auth(adminToken),
      payload: {
        sucursalId: SUCURSAL,
        metodoPagoId: METODO,
        items: [{ productoId: PRODUCTO, cantidad: 99_999 }],
      },
    });

    expect(res.statusCode).toBe(409);
    expect(res.json().error.code).toBe("CONFLICT");
    expect(await prisma.venta.count()).toBe(ventasAntes);
    expect(await stockEnSucursal(PRODUCTO, SUCURSAL)).toBe(stockAntes);
  });

  it("aplica descuento global y valida los importes", async () => {
    const res = await app.inject({
      method: "POST",
      url: "/api/v1/ventas",
      headers: auth(adminToken),
      payload: {
        sucursalId: SUCURSAL,
        metodoPagoId: METODO,
        descuento: 10,
        items: [{ productoId: PRODUCTO, cantidad: 1 }],
      },
    });

    expect(res.statusCode).toBe(201);
    const venta = res.json();
    // base 48.9 - 10% = 44.01 ; IVA 16% = 7.04 ; total = 51.05
    expect(venta.subtotal).toBeCloseTo(44.01, 2);
    expect(venta.total).toBeCloseTo(51.05, 2);
  });
});

describe("Ventas: anulación y reversión de stock", () => {
  it("revierte el stock al anular la venta", async () => {
    const creada = await app.inject({
      method: "POST",
      url: "/api/v1/ventas",
      headers: auth(adminToken),
      payload: {
        sucursalId: SUCURSAL,
        metodoPagoId: METODO,
        items: [{ productoId: PRODUCTO, cantidad: 3 }],
      },
    });
    expect(creada.statusCode).toBe(201);
    const venta = creada.json();

    const stockTrasVenta = await stockEnSucursal(PRODUCTO, SUCURSAL);

    const anulada = await app.inject({
      method: "POST",
      url: `/api/v1/ventas/${venta.id}/anular`,
      headers: auth(adminToken),
      payload: { motivo: "Producto defectuoso devuelto por el cliente" },
    });

    expect(anulada.statusCode).toBe(200);
    expect(anulada.json().estado).toBe("ANULADA");
    expect(await stockEnSucursal(PRODUCTO, SUCURSAL)).toBe(stockTrasVenta + 3);

    // No se puede anular dos veces.
    const repetida = await app.inject({
      method: "POST",
      url: `/api/v1/ventas/${venta.id}/anular`,
      headers: auth(adminToken),
      payload: { motivo: "Intento duplicado" },
    });
    expect(repetida.statusCode).toBe(409);
  });
});

describe("Permisos (RBAC)", () => {
  it("el vendedor no puede crear productos", async () => {
    const res = await app.inject({
      method: "POST",
      url: "/api/v1/productos",
      headers: auth(vendedorToken),
      payload: {
        sku: "TEST-0001",
        nombre: "Producto de prueba",
        categoriaId: "cat-frenos",
        precioCosto: 1,
        precioVenta: 2,
      },
    });
    expect(res.statusCode).toBe(403);
    expect(res.json().error.code).toBe("FORBIDDEN");
  });

  it("el vendedor sí puede consultar productos", async () => {
    const res = await app.inject({
      method: "GET",
      url: "/api/v1/productos",
      headers: auth(vendedorToken),
    });
    expect(res.statusCode).toBe(200);
    expect(Array.isArray(res.json().data)).toBe(true);
  });
});

describe("Comprobante", () => {
  it("genera el comprobante en JSON y en PDF", async () => {
    const ventaRes = await app.inject({
      method: "POST",
      url: "/api/v1/ventas",
      headers: auth(adminToken),
      payload: {
        cliente: "Cliente comprobante",
        sucursalId: SUCURSAL,
        metodoPagoId: METODO,
        items: [{ productoId: PRODUCTO, cantidad: 1 }],
      },
    });
    const venta = ventaRes.json();

    const jsonRes = await app.inject({
      method: "GET",
      url: `/api/v1/ventas/${venta.id}/comprobante?formato=json`,
      headers: auth(adminToken),
    });
    expect(jsonRes.statusCode).toBe(200);
    expect(jsonRes.json().empresa.nombre).toBe("Supply");
    expect(jsonRes.json().comprobante.folio).toBe(venta.folio);

    const pdfRes = await app.inject({
      method: "GET",
      url: `/api/v1/ventas/${venta.id}/comprobante?formato=pdf`,
      headers: auth(adminToken),
    });
    expect(pdfRes.statusCode).toBe(200);
    expect(pdfRes.headers["content-type"]).toContain("application/pdf");
    // Firma de un archivo PDF
    expect(pdfRes.rawPayload.subarray(0, 4).toString()).toBe("%PDF");
  });
});

describe("Reportes", () => {
  it("devuelve métricas del dashboard", async () => {
    const res = await app.inject({
      method: "GET",
      url: "/api/v1/reportes/dashboard",
      headers: auth(adminToken),
    });
    expect(res.statusCode).toBe(200);
    const data = res.json();
    expect(data.ventasHoy).toBeDefined();
    expect(Array.isArray(data.serieUltimos7Dias)).toBe(true);
    expect(data.serieUltimos7Dias).toHaveLength(7);
    expect(data.ventasPorCategoria.length).toBeGreaterThan(0);
  });

  it("exporta ventas a CSV", async () => {
    const res = await app.inject({
      method: "GET",
      url: "/api/v1/reportes/export.csv?tipo=ventas",
      headers: auth(adminToken),
    });
    expect(res.statusCode).toBe(200);
    expect(res.headers["content-type"]).toContain("text/csv");
    expect(res.body.split("\n").length).toBeGreaterThan(1);
  });
});
