import { csvWithBom } from "../../shared/csv";
import { num, round2 } from "../../shared/numbers";
import { computeEstado } from "../../shared/stock";
import { reporteRepository as repo, type VentaReporte } from "./repository";
import {
  resolveRange,
  type AgruparInput,
  type ExportInput,
  type RangoInput,
  type TopInput,
} from "./schema";

// ── Utilidades de agregación (en memoria: portable entre PostgreSQL y SQLite) ──

function totalVentas(ventas: VentaReporte[]): number {
  return round2(ventas.reduce((acc, v) => acc + num(v.total), 0));
}

function unidadesVendidas(ventas: VentaReporte[]): number {
  return ventas.reduce(
    (acc, v) => acc + v.detalles.reduce((a, d) => a + d.cantidad, 0),
    0
  );
}

function dayKey(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function monthKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

function weekKey(date: Date): string {
  const copy = new Date(date);
  const day = (copy.getDay() + 6) % 7; // lunes = 0
  copy.setDate(copy.getDate() - day);
  copy.setHours(0, 0, 0, 0);
  return dayKey(copy);
}

interface Acumulado {
  total: number;
  cantidad: number;
  unidades: number;
}

function agrupar(ventas: VentaReporte[], keyFn: (v: VentaReporte) => string) {
  const map = new Map<string, Acumulado>();
  for (const venta of ventas) {
    const key = keyFn(venta);
    const acc = map.get(key) ?? { total: 0, cantidad: 0, unidades: 0 };
    acc.total = round2(acc.total + num(venta.total));
    acc.cantidad += 1;
    acc.unidades += venta.detalles.reduce((a, d) => a + d.cantidad, 0);
    map.set(key, acc);
  }
  return map;
}

function serie(ventas: VentaReporte[], por: "dia" | "semana" | "mes") {
  const keyFn =
    por === "dia" ? (v: VentaReporte) => dayKey(v.fecha)
    : por === "mes" ? (v: VentaReporte) => monthKey(v.fecha)
    : (v: VentaReporte) => weekKey(v.fecha);
  return [...agrupar(ventas, keyFn).entries()]
    .map(([periodo, agg]) => ({ periodo, ...agg }))
    .sort((a, b) => a.periodo.localeCompare(b.periodo));
}

function serieDiaria(ventas: VentaReporte[], desde: Date, hasta: Date) {
  const map = agrupar(ventas, (v) => dayKey(v.fecha));
  const resultado: (Acumulado & { periodo: string })[] = [];
  const cursor = new Date(desde);
  cursor.setHours(0, 0, 0, 0);
  const fin = new Date(hasta);
  while (cursor <= fin) {
    const key = dayKey(cursor);
    const acc = map.get(key) ?? { total: 0, cantidad: 0, unidades: 0 };
    resultado.push({ periodo: key, ...acc });
    cursor.setDate(cursor.getDate() + 1);
  }
  return resultado;
}

function porCategoria(ventas: VentaReporte[]) {
  const map = new Map<string, { categoria: string; unidades: number; total: number }>();
  for (const venta of ventas) {
    for (const detalle of venta.detalles) {
      const key = detalle.producto.categoria.nombre;
      const acc = map.get(key) ?? { categoria: key, unidades: 0, total: 0 };
      acc.unidades += detalle.cantidad;
      acc.total = round2(acc.total + (num(detalle.total) - num(detalle.impuesto)));
      map.set(key, acc);
    }
  }
  return [...map.values()].sort((a, b) => b.total - a.total);
}

function porSucursal(ventas: VentaReporte[]) {
  const map = new Map<string, { sucursalId: string; sucursal: string; unidades: number; total: number }>();
  for (const venta of ventas) {
    const key = venta.sucursal.id;
    const acc = map.get(key) ?? {
      sucursalId: key,
      sucursal: venta.sucursal.nombre,
      unidades: 0,
      total: 0,
    };
    acc.unidades += venta.detalles.reduce((a, d) => a + d.cantidad, 0);
    acc.total = round2(acc.total + num(venta.total));
    map.set(key, acc);
  }
  return [...map.values()].sort((a, b) => b.total - a.total);
}

function porMetodoPago(ventas: VentaReporte[]) {
  const map = new Map<string, { metodoPago: string; cantidad: number; total: number }>();
  for (const venta of ventas) {
    const key = venta.metodoPago.nombre;
    const acc = map.get(key) ?? { metodoPago: key, cantidad: 0, total: 0 };
    acc.cantidad += 1;
    acc.total = round2(acc.total + num(venta.total));
    map.set(key, acc);
  }
  return [...map.values()].sort((a, b) => b.total - a.total);
}

function rankingProductos(ventas: VentaReporte[], limit: number, asc = false) {
  const map = new Map<
    string,
    { productoId: string; sku: string; nombre: string; unidades: number; total: number }
  >();
  for (const venta of ventas) {
    for (const detalle of venta.detalles) {
      const acc = map.get(detalle.productoId) ?? {
        productoId: detalle.productoId,
        sku: detalle.producto.sku,
        nombre: detalle.producto.nombre,
        unidades: 0,
        total: 0,
      };
      acc.unidades += detalle.cantidad;
      acc.total = round2(acc.total + (num(detalle.total) - num(detalle.impuesto)));
      map.set(detalle.productoId, acc);
    }
  }
  const lista = [...map.values()].sort((a, b) =>
    asc ? a.unidades - b.unidades : b.unidades - a.unidades
  );
  return lista.slice(0, limit);
}

export const reporteService = {
  async dashboard() {
    const now = new Date();
    const inicioDia = new Date(now);
    inicioDia.setHours(0, 0, 0, 0);
    const inicioMes = new Date(now.getFullYear(), now.getMonth(), 1);
    const inicio7 = new Date(now);
    inicio7.setDate(inicio7.getDate() - 6);
    inicio7.setHours(0, 0, 0, 0);

    const [hoy, mes, ultimos7, alertas, inventario] = await Promise.all([
      repo.ventasEnRango(inicioDia, now),
      repo.ventasEnRango(inicioMes, now),
      repo.ventasEnRango(inicio7, now),
      repo.conteoAlertas(),
      repo.inventarioTotal(),
    ]);

    const totalMes = totalVentas(mes);
    return {
      generadoEn: now,
      ventasHoy: { total: totalVentas(hoy), cantidad: hoy.length },
      ventasMes: {
        total: totalMes,
        cantidad: mes.length,
        unidades: unidadesVendidas(mes),
        ticketPromedio: mes.length > 0 ? round2(totalMes / mes.length) : 0,
      },
      alertas: {
        productosStockBajo: alertas.stockBajo,
        productosAgotados: alertas.agotados,
      },
      inventario: { unidadesTotales: inventario },
      serieUltimos7Dias: serieDiaria(ultimos7, inicio7, now),
      ventasPorCategoria: porCategoria(mes),
      ventasPorSucursal: porSucursal(mes),
      ventasPorMetodoPago: porMetodoPago(mes),
      topProductos: rankingProductos(mes, 5),
    };
  },

  async ventasPorPeriodo(query: AgruparInput) {
    const { desde, hasta } = resolveRange(query.desde, query.hasta);
    const ventas = await repo.ventasEnRango(desde, hasta);
    return {
      desde,
      hasta,
      agrupar: query.agrupar,
      serie:
        query.agrupar === "dia"
          ? serieDiaria(ventas, desde, hasta)
          : serie(ventas, query.agrupar),
      totales: {
        total: totalVentas(ventas),
        cantidad: ventas.length,
        unidades: unidadesVendidas(ventas),
        ticketPromedio: ventas.length > 0 ? round2(totalVentas(ventas) / ventas.length) : 0,
      },
    };
  },

  async ventasPorCategoria(query: RangoInput) {
    const { desde, hasta } = resolveRange(query.desde, query.hasta);
    return { desde, hasta, datos: porCategoria(await repo.ventasEnRango(desde, hasta)) };
  },

  async ventasPorSucursal(query: RangoInput) {
    const { desde, hasta } = resolveRange(query.desde, query.hasta);
    return { desde, hasta, datos: porSucursal(await repo.ventasEnRango(desde, hasta)) };
  },

  async ventasPorMetodoPago(query: RangoInput) {
    const { desde, hasta } = resolveRange(query.desde, query.hasta);
    return { desde, hasta, datos: porMetodoPago(await repo.ventasEnRango(desde, hasta)) };
  },

  async productosMasVendidos(query: TopInput) {
    const { desde, hasta } = resolveRange(query.desde, query.hasta);
    return {
      desde,
      hasta,
      datos: rankingProductos(await repo.ventasEnRango(desde, hasta), query.limit),
    };
  },

  async productosMenosVendidos(query: TopInput) {
    const { desde, hasta } = resolveRange(query.desde, query.hasta);
    return {
      desde,
      hasta,
      datos: rankingProductos(await repo.ventasEnRango(desde, hasta), query.limit, true),
    };
  },

  async ticketPromedio(query: RangoInput) {
    const { desde, hasta } = resolveRange(query.desde, query.hasta);
    const ventas = await repo.ventasEnRango(desde, hasta);
    const total = totalVentas(ventas);
    return {
      desde,
      hasta,
      cantidadVentas: ventas.length,
      total,
      ticketPromedio: ventas.length > 0 ? round2(total / ventas.length) : 0,
    };
  },

  /** Margen estimado usando el costo actual del producto (aproximación). */
  async margenEstimado(query: RangoInput) {
    const { desde, hasta } = resolveRange(query.desde, query.hasta);
    const ventas = await repo.ventasEnRango(desde, hasta);

    let ingreso = 0;
    let costo = 0;
    for (const venta of ventas) {
      for (const detalle of venta.detalles) {
        ingreso = round2(ingreso + (num(detalle.total) - num(detalle.impuesto)));
        costo = round2(costo + num(detalle.producto.precioCosto) * detalle.cantidad);
      }
    }
    const margen = round2(ingreso - costo);
    return {
      desde,
      hasta,
      ingreso,
      costo,
      margen,
      margenPorcentaje: ingreso > 0 ? round2((margen / ingreso) * 100) : 0,
    };
  },

  /** Rotación de inventario (aproximada): unidades vendidas / inventario actual. */
  async rotacionInventario(query: RangoInput) {
    const { desde, hasta } = resolveRange(query.desde, query.hasta);
    const [ventas, inventario] = await Promise.all([
      repo.ventasEnRango(desde, hasta),
      repo.inventarioTotal(),
    ]);
    const unidades = unidadesVendidas(ventas);
    return {
      desde,
      hasta,
      unidadesVendidas: unidades,
      inventarioActual: inventario,
      rotacion: inventario > 0 ? round2(unidades / inventario) : 0,
    };
  },

  /** Exporta datos a CSV. Devuelve { filename, csv }. */
  async exportarCsv(query: ExportInput): Promise<{ filename: string; csv: string }> {
    const { desde, hasta } = resolveRange(query.desde, query.hasta);

    if (query.tipo === "productos") {
      const productos = await repo.productosConDetalle();
      const rows = productos.map((p) => ({
        sku: p.sku,
        nombre: p.nombre,
        categoria: p.categoria.nombre,
        marca: p.marca?.nombre ?? "",
        precioCosto: num(p.precioCosto),
        precioVenta: num(p.precioVenta),
        stock: p.stockTotal,
        stockMinimo: p.stockMinimo,
        estado: computeEstado(p.stockTotal, p.stockMinimo),
        activo: p.activo,
      }));
      return { filename: "productos.csv", csv: csvWithBom(rows) };
    }

    if (query.tipo === "inventario") {
      const items = await repo.inventarioDetallado();
      const rows = items.map((r) => ({
        sucursal: r.sucursal.nombre,
        sku: r.producto.sku,
        producto: r.producto.nombre,
        stock: r.stock,
        stockMinimo: r.producto.stockMinimo,
        estado: computeEstado(r.stock, r.producto.stockMinimo),
      }));
      return { filename: "inventario.csv", csv: csvWithBom(rows) };
    }

    if (query.tipo === "movimientos") {
      const movimientos = await repo.movimientosEnRango(desde, hasta);
      const rows = movimientos.map((m) => ({
        fecha: m.createdAt.toISOString(),
        tipo: m.tipo,
        sku: m.producto.sku,
        producto: m.producto.nombre,
        cantidad: m.cantidad,
        sucursalOrigen: m.sucursalOrigen?.nombre ?? "",
        sucursalDestino: m.sucursalDestino?.nombre ?? "",
        usuario: m.usuario.nombre,
        motivo: m.motivo ?? "",
        referencia: m.referencia ?? "",
      }));
      return { filename: "movimientos.csv", csv: csvWithBom(rows) };
    }

    const ventas = await repo.ventasEnRango(desde, hasta);
    const rows = ventas.map((v) => ({
      folio: v.folio,
      fecha: v.fecha.toISOString(),
      cliente: v.cliente,
      sucursal: v.sucursal.nombre,
      metodoPago: v.metodoPago.nombre,
      moneda: v.moneda,
      estado: v.estado,
      subtotal: num(v.subtotal),
      descuento: num(v.descuento),
      impuesto: num(v.impuesto),
      total: num(v.total),
      unidades: v.detalles.reduce((a, d) => a + d.cantidad, 0),
    }));
    return { filename: "ventas.csv", csv: csvWithBom(rows) };
  },
};
