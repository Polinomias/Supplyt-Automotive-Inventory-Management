/**
 * Seed de Supply API.
 *
 * Crea datos de ejemplo realistas (sucursales, catálogo, impuestos, métodos de
 * pago, configuración y los tres roles de usuario) de forma IDEMPOTENTE:
 * se puede ejecutar varias veces sin duplicar registros (usa ids fijos + upsert).
 *
 *   pnpm run seed
 */
import { prisma } from "../src/db/prisma";
import { hashPassword } from "../src/shared/crypto";

const PASSWORD_DEMO = "supply2025";

interface SemillaMarca {
  id: string;
  nombre: string;
  pais?: string;
  modelos?: { id: string; nombre: string; anioDesde?: number; anioHasta?: number }[];
}

const CATEGORIAS = [
  { id: "cat-frenos", nombre: "Frenos", descripcion: "Pastillas, discos, líquidos y sistemas de freno" },
  { id: "cat-filtros", nombre: "Filtros", descripcion: "Filtros de aceite, aire, combustible y cabina" },
  { id: "cat-encendido", nombre: "Encendido", descripcion: "Bujías, bobinas y cables de encendido" },
  { id: "cat-suspension", nombre: "Suspensión", descripcion: "Amortiguadores, resortes y terminales" },
  { id: "cat-electrico", nombre: "Eléctrico", descripcion: "Baterías, alternadores y arranques" },
  { id: "cat-motor", nombre: "Motor", descripcion: "Correas, bombas y componentes internos" },
  { id: "cat-iluminacion", nombre: "Iluminación", descripcion: "Bombillos, faros y luces LED" },
  { id: "cat-lubricantes", nombre: "Lubricantes", descripcion: "Aceites y grasas (IVA reducido)" },
];

const MARCAS: SemillaMarca[] = [
  // Marcas de repuestos
  { id: "marca-bosch", nombre: "Bosch", pais: "Alemania" },
  { id: "marca-mann", nombre: "Mann Filter", pais: "Alemania" },
  { id: "marca-ngk", nombre: "NGK", pais: "Japón" },
  { id: "marca-monroe", nombre: "Monroe", pais: "Estados Unidos" },
  { id: "marca-duncan", nombre: "Duncan", pais: "Venezuela" },
  { id: "marca-gates", nombre: "Gates", pais: "Estados Unidos" },
  { id: "marca-osram", nombre: "Osram", pais: "Alemania" },
  // Marcas de vehículos (+ modelos para compatibilidad)
  {
    id: "vmarca-chevrolet",
    nombre: "Chevrolet",
    pais: "Estados Unidos",
    modelos: [
      { id: "mod-aveo", nombre: "Aveo", anioDesde: 2006, anioHasta: 2024 },
      { id: "mod-cruze", nombre: "Cruze", anioDesde: 2009, anioHasta: 2023 },
      { id: "mod-spark", nombre: "Spark", anioDesde: 2005, anioHasta: 2022 },
      { id: "mod-tahoe", nombre: "Tahoe", anioDesde: 2000, anioHasta: 2025 },
    ],
  },
  {
    id: "vmarca-ford",
    nombre: "Ford",
    pais: "Estados Unidos",
    modelos: [
      { id: "mod-fiesta", nombre: "Fiesta", anioDesde: 2004, anioHasta: 2023 },
      { id: "mod-focus", nombre: "Focus", anioDesde: 2000, anioHasta: 2021 },
      { id: "mod-explorer", nombre: "Explorer", anioDesde: 2002, anioHasta: 2025 },
      { id: "mod-f150", nombre: "F-150", anioDesde: 1998, anioHasta: 2025 },
    ],
  },
  {
    id: "vmarca-dodge",
    nombre: "Dodge",
    pais: "Estados Unidos",
    modelos: [
      { id: "mod-ram", nombre: "Ram", anioDesde: 2002, anioHasta: 2025 },
      { id: "mod-journey", nombre: "Journey", anioDesde: 2009, anioHasta: 2020 },
      { id: "mod-caliber", nombre: "Caliber", anioDesde: 2007, anioHasta: 2012 },
    ],
  },
  {
    id: "vmarca-toyota",
    nombre: "Toyota",
    pais: "Japón",
    modelos: [
      { id: "mod-corolla", nombre: "Corolla", anioDesde: 1998, anioHasta: 2025 },
      { id: "mod-hilux", nombre: "Hilux", anioDesde: 2000, anioHasta: 2025 },
      { id: "mod-fortuner", nombre: "Fortuner", anioDesde: 2005, anioHasta: 2025 },
    ],
  },
  {
    id: "vmarca-hyundai",
    nombre: "Hyundai",
    pais: "Corea del Sur",
    modelos: [
      { id: "mod-accent", nombre: "Accent", anioDesde: 2000, anioHasta: 2025 },
      { id: "mod-tucson", nombre: "Tucson", anioDesde: 2005, anioHasta: 2025 },
    ],
  },
  {
    id: "vmarca-mazda",
    nombre: "Mazda",
    pais: "Japón",
    modelos: [
      { id: "mod-mazda3", nombre: "Mazda 3", anioDesde: 2004, anioHasta: 2025 },
      { id: "mod-bt50", nombre: "BT-50", anioDesde: 2007, anioHasta: 2025 },
    ],
  },
];

const SUCURSALES = [
  { id: "suc-centro", nombre: "Sucursal Centro", direccion: "Av. Bolívar, local 12, Caracas", encargado: "Ana Méndez", telefono: "+58 212-555-0182" },
  { id: "suc-norte", nombre: "Sucursal Norte", direccion: "C.C. Industrial Norte, Valencia", encargado: "Luis Rojas", telefono: "+58 212-555-0194" },
  { id: "suc-este", nombre: "Sucursal Este", direccion: "Av. Francisco de Miranda, Caracas", encargado: "Sofía León", telefono: "+58 212-555-0170" },
];

const METODOS_PAGO = [
  { id: "mp-efectivo", nombre: "Efectivo USD", moneda: "USD" },
  { id: "mp-transferencia", nombre: "Transferencia", moneda: "BS" },
  { id: "mp-pago-movil", nombre: "Pago móvil", moneda: "BS" },
  { id: "mp-zelle", nombre: "Zelle", moneda: "USD" },
  { id: "mp-punto", nombre: "Punto de venta", moneda: "BS" },
];

const PRODUCTOS = [
  { id: "prod-1", sku: "BRK-2048", nombre: "Pastillas de freno cerámicas", categoriaId: "cat-frenos", marcaId: "marca-bosch", precioCosto: 31.5, precioVenta: 48.9, stockMinimo: 8 },
  { id: "prod-2", sku: "FLT-1102", nombre: "Filtro de aceite premium", categoriaId: "cat-filtros", marcaId: "marca-mann", precioCosto: 7.5, precioVenta: 12.5, stockMinimo: 10 },
  { id: "prod-3", sku: "SPK-4011", nombre: "Bujía iridium IX", categoriaId: "cat-encendido", marcaId: "marca-ngk", precioCosto: 5.4, precioVenta: 9.8, stockMinimo: 12 },
  { id: "prod-4", sku: "SUS-3004", nombre: "Amortiguador delantero", categoriaId: "cat-suspension", marcaId: "marca-monroe", precioCosto: 48, precioVenta: 72, stockMinimo: 4 },
  { id: "prod-5", sku: "BAT-5520", nombre: "Batería 12V 650A", categoriaId: "cat-electrico", marcaId: "marca-duncan", precioCosto: 82, precioVenta: 118, stockMinimo: 5 },
  { id: "prod-6", sku: "BLT-2090", nombre: "Correa de distribución", categoriaId: "cat-motor", marcaId: "marca-gates", precioCosto: 24.9, precioVenta: 38.4, stockMinimo: 7 },
  { id: "prod-7", sku: "LGT-7401", nombre: "Bombillo LED H4", categoriaId: "cat-iluminacion", marcaId: "marca-osram", precioCosto: 16.5, precioVenta: 26.5, stockMinimo: 8 },
];

const STOCKS = [
  { productoId: "prod-1", sucursalId: "suc-centro", stock: 28 },
  { productoId: "prod-1", sucursalId: "suc-norte", stock: 10 },
  { productoId: "prod-2", sucursalId: "suc-centro", stock: 6 },
  { productoId: "prod-3", sucursalId: "suc-norte", stock: 42 },
  { productoId: "prod-4", sucursalId: "suc-norte", stock: 0 },
  { productoId: "prod-5", sucursalId: "suc-este", stock: 9 },
  { productoId: "prod-6", sucursalId: "suc-centro", stock: 3 },
  { productoId: "prod-7", sucursalId: "suc-este", stock: 18 },
  { productoId: "prod-7", sucursalId: "suc-centro", stock: 5 },
];

const COMPATIBILIDADES = [
  { productoId: "prod-1", modeloId: "mod-corolla" }, // Pastillas → Toyota Corolla
  { productoId: "prod-4", modeloId: "mod-aveo" }, // Amortiguador → Chevrolet Aveo
  { productoId: "prod-6", modeloId: "mod-accent" }, // Correa → Hyundai Accent
];

const USUARIOS = [
  { id: "usr-admin", nombre: "Administrador", email: "admin@supply.com", rol: "ADMINISTRADOR" },
  { id: "usr-vendedor", nombre: "Ana Méndez", email: "vendedor@supply.com", rol: "VENDEDOR" },
  { id: "usr-almacen", nombre: "Luis Rojas", email: "almacen@supply.com", rol: "ALMACENISTA" },
];

export async function seed(): Promise<void> {
  console.log("▶ Sembrando datos de Supply...");

  // ── Configuración general (registro único) ────────────────────
  const config = {
    empresaNombre: "Supply",
    rif: "J-40123456-7",
    direccion: "Av. Bolívar, Torre Supply, Caracas, Venezuela",
    telefono: "+58 212-555-0100",
    monedaBase: "USD",
    tasaCambio: 40,
    umbralStockMinimo: 10,
  };
  await prisma.configuracion.upsert({
    where: { id: "singleton" },
    update: config,
    create: { id: "singleton", ...config },
  });

  // ── Usuarios (3 roles) ────────────────────────────────────────
  const passwordHash = await hashPassword(PASSWORD_DEMO);
  for (const usuario of USUARIOS) {
    await prisma.usuario.upsert({
      where: { email: usuario.email },
      update: { nombre: usuario.nombre, rol: usuario.rol, activo: true },
      create: {
        id: usuario.id,
        nombre: usuario.nombre,
        email: usuario.email,
        rol: usuario.rol,
        passwordHash,
        activo: true,
      },
    });
  }

  // ── Sucursales ────────────────────────────────────────────────
  for (const sucursal of SUCURSALES) {
    await prisma.sucursal.upsert({
      where: { id: sucursal.id },
      update: { ...sucursal, activa: true },
      create: { ...sucursal, activa: true },
    });
  }

  // ── Categorías ────────────────────────────────────────────────
  for (const categoria of CATEGORIAS) {
    await prisma.categoria.upsert({
      where: { id: categoria.id },
      update: { nombre: categoria.nombre, descripcion: categoria.descripcion },
      create: categoria,
    });
  }

  // ── Marcas y modelos de vehículo ──────────────────────────────
  for (const marca of MARCAS) {
    await prisma.marca.upsert({
      where: { id: marca.id },
      update: { nombre: marca.nombre, pais: marca.pais ?? null },
      create: { id: marca.id, nombre: marca.nombre, pais: marca.pais ?? null },
    });
    for (const modelo of marca.modelos ?? []) {
      await prisma.modeloVehiculo.upsert({
        where: { id: modelo.id },
        update: {
          nombre: modelo.nombre,
          marcaId: marca.id,
          anioDesde: modelo.anioDesde ?? null,
          anioHasta: modelo.anioHasta ?? null,
        },
        create: {
          id: modelo.id,
          nombre: modelo.nombre,
          marcaId: marca.id,
          anioDesde: modelo.anioDesde ?? null,
          anioHasta: modelo.anioHasta ?? null,
        },
      });
    }
  }

  // ── Productos ─────────────────────────────────────────────────
  for (const producto of PRODUCTOS) {
    await prisma.producto.upsert({
      where: { id: producto.id },
      update: { ...producto, activo: true },
      create: { ...producto, activo: true },
    });
  }

  // ── Stock por sucursal + total denormalizado ──────────────────
  for (const stock of STOCKS) {
    await prisma.productoSucursal.upsert({
      where: {
        productoId_sucursalId: { productoId: stock.productoId, sucursalId: stock.sucursalId },
      },
      update: { stock: stock.stock },
      create: stock,
    });
  }
  for (const producto of PRODUCTOS) {
    const agg = await prisma.productoSucursal.aggregate({
      _sum: { stock: true },
      where: { productoId: producto.id },
    });
    await prisma.producto.update({
      where: { id: producto.id },
      data: { stockTotal: agg._sum.stock ?? 0 },
    });
  }

  // ── Compatibilidad producto ↔ modelo ──────────────────────────
  for (const compat of COMPATIBILIDADES) {
    await prisma.productoCompatibilidad.upsert({
      where: {
        productoId_modeloId: { productoId: compat.productoId, modeloId: compat.modeloId },
      },
      update: {},
      create: compat,
    });
  }

  // ── Impuestos y su relación con categorías ────────────────────
  const ivaGeneral = { id: "imp-iva16", nombre: "IVA General", porcentaje: 16, activo: true };
  const ivaReducido = { id: "imp-iva8", nombre: "IVA Reducido", porcentaje: 8, activo: true };
  await prisma.impuesto.upsert({
    where: { id: ivaGeneral.id },
    update: ivaGeneral,
    create: ivaGeneral,
  });
  await prisma.impuesto.upsert({
    where: { id: ivaReducido.id },
    update: ivaReducido,
    create: ivaReducido,
  });

  for (const categoria of CATEGORIAS) {
    const impuestoId = categoria.id === "cat-lubricantes" ? ivaReducido.id : ivaGeneral.id;
    await prisma.impuestoCategoria.upsert({
      where: { impuestoId_categoriaId: { impuestoId, categoriaId: categoria.id } },
      update: {},
      create: { impuestoId, categoriaId: categoria.id },
    });
  }

  // ── Métodos de pago ───────────────────────────────────────────
  for (const metodo of METODOS_PAGO) {
    await prisma.metodoPago.upsert({
      where: { id: metodo.id },
      update: { nombre: metodo.nombre, moneda: metodo.moneda, activo: true },
      create: { ...metodo, activo: true },
    });
  }

  console.log("✔ Seed completado.");
  console.log(`  Usuarios demo (contraseña: ${PASSWORD_DEMO}):`);
  for (const u of USUARIOS) console.log(`   · ${u.email}  (${u.rol})`);
}

// Se ejecuta solo si se invoca directamente (`pnpm run seed`), no al importarlo
// desde los tests. Bajo vitest/ESM `require` no existe, así que no se auto-ejecuta.
const isDirectRun = typeof require !== "undefined" && require.main === module;

if (isDirectRun) {
  seed()
    .then(async () => {
      await prisma.$disconnect();
    })
    .catch(async (error) => {
      console.error("✖ Error durante el seed:", error);
      await prisma.$disconnect();
      process.exit(1);
    });
}
