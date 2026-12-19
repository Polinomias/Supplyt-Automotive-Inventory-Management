import { prisma } from "../../db/prisma";
import { recordAudit } from "../../shared/audit";
import { badRequest, conflict, notFound } from "../../shared/errors";
import { paginated, toSkipTake, type PaginationInput } from "../../shared/http";
import { num, round2 } from "../../shared/numbers";
import { getBranchStock, incrementStock } from "../../shared/stockOps";
import {
  ventaInclude,
  ventaRepository as repo,
  type ProductoVenta,
  type VentaConRelaciones,
} from "./repository";
import type { CreateVentaInput } from "./schema";

function toDto(v: VentaConRelaciones) {
  return {
    id: v.id,
    folio: v.folio,
    fecha: v.fecha,
    cliente: v.cliente,
    estado: v.estado,
    motivoAnulacion: v.motivoAnulacion,
    anuladaAt: v.anuladaAt,
    sucursal: v.sucursal,
    usuario: v.usuario,
    metodoPago: v.metodoPago,
    moneda: v.moneda,
    tasaCambio: num(v.tasaCambio, 4),
    subtotal: num(v.subtotal),
    descuento: num(v.descuento),
    impuesto: num(v.impuesto),
    total: num(v.total),
    totalBs: round2(num(v.total) * num(v.tasaCambio, 4)),
    items: v.detalles.map((d) => ({
      id: d.id,
      productoId: d.productoId,
      sku: d.producto.sku,
      nombre: d.nombreSnapshot,
      cantidad: d.cantidad,
      precioUnitario: num(d.precioUnitario),
      descuento: num(d.descuento),
      impuesto: num(d.impuesto),
      total: num(d.total),
    })),
  };
}

interface CalculoLinea {
  productoId: string;
  nombreSnapshot: string;
  cantidad: number;
  precioUnitario: number;
  descuento: number;
  impuesto: number;
  total: number;
}

function isUniqueError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    (error as { code?: string }).code === "P2002"
  );
}

export const ventaService = {
  async list(
    query: PaginationInput & {
      q?: string;
      sucursalId?: string;
      metodoPagoId?: string;
      estado?: string;
      desde?: string;
      hasta?: string;
    }
  ) {
    const where: Record<string, unknown> = {};
    if (query.q) {
      where.OR = [{ folio: { contains: query.q } }, { cliente: { contains: query.q } }];
    }
    if (query.sucursalId) where.sucursalId = query.sucursalId;
    if (query.metodoPagoId) where.metodoPagoId = query.metodoPagoId;
    if (query.estado) where.estado = query.estado;
    if (query.desde || query.hasta) {
      where.fecha = {
        ...(query.desde ? { gte: new Date(query.desde) } : {}),
        ...(query.hasta ? { lte: new Date(query.hasta) } : {}),
      };
    }

    const { skip, take } = toSkipTake(query.page, query.pageSize);
    const [rows, total] = await repo.list(where as never, skip, take);
    return paginated(rows.map(toDto), total, query.page, query.pageSize);
  },

  async get(id: string) {
    const venta = await repo.findById(id);
    if (!venta) throw notFound("Venta no encontrada");
    return toDto(venta);
  },

  /**
   * Registra una venta de forma ATÓMICA:
   *  - valida stock de cada producto en la sucursal
   *  - calcula descuentos (línea + global) e impuestos por categoría
   *  - crea la venta y sus detalles
   *  - descuenta el stock y registra los movimientos de salida
   * Si algo falla, toda la transacción se revierte (no queda stock inconsistente).
   */
  async crear(input: CreateVentaInput, usuarioId: string, ip?: string) {
    const metodo = await repo.findMetodoPago(input.metodoPagoId);
    if (!metodo || !metodo.activo) throw badRequest("Método de pago inválido o inactivo");

    const sucursal = await repo.findSucursal(input.sucursalId);
    if (!sucursal || !sucursal.activa) throw badRequest("Sucursal inválida o inactiva");

    const productos = await repo.findProductos([
      ...new Set(input.items.map((i) => i.productoId)),
    ]);
    const porId = new Map<string, ProductoVenta>(productos.map((p) => [p.id, p]));
    for (const item of input.items) {
      const producto = porId.get(item.productoId);
      if (!producto) throw notFound(`Producto ${item.productoId} no encontrado`);
      if (!producto.activo) throw badRequest(`El producto "${producto.nombre}" está inactivo`);
    }

    const tasas = await repo.taxByCategoria();

    // Cantidad total por producto (para validar stock y descontar una sola vez).
    const cantidades = new Map<string, number>();
    for (const item of input.items) {
      cantidades.set(item.productoId, (cantidades.get(item.productoId) ?? 0) + item.cantidad);
    }

    // ── Cálculo de importes ────────────────────────────────────
    const baseLineas = input.items.map((item) => {
      const producto = porId.get(item.productoId)!;
      const precio = num(producto.precioVenta);
      const bruto = round2(precio * item.cantidad);
      const descLinea = round2(bruto * (item.descuento / 100));
      return {
        productoId: item.productoId,
        nombreSnapshot: producto.nombre,
        cantidad: item.cantidad,
        precioUnitario: precio,
        descLinea,
        baseLinea: round2(bruto - descLinea),
        tasa: tasas.get(producto.categoriaId) ?? 0,
      };
    });

    const baseTotal = round2(baseLineas.reduce((acc, l) => acc + l.baseLinea, 0));
    const descuentoGlobal = round2(baseTotal * (input.descuento / 100));
    const factor = baseTotal > 0 ? (baseTotal - descuentoGlobal) / baseTotal : 1;

    let impuestoTotal = 0;
    let descuentoTotal = 0;
    let subtotal = 0;
    const lineas: CalculoLinea[] = baseLineas.map((l) => {
      const baseFinal = round2(l.baseLinea * factor);
      const impuestoLinea = round2(baseFinal * (l.tasa / 100));
      const descProporcionalGlobal = round2((l.baseLinea - baseFinal) + 0);
      impuestoTotal = round2(impuestoTotal + impuestoLinea);
      descuentoTotal = round2(descuentoTotal + l.descLinea + descProporcionalGlobal);
      subtotal = round2(subtotal + baseFinal);
      return {
        productoId: l.productoId,
        nombreSnapshot: l.nombreSnapshot,
        cantidad: l.cantidad,
        precioUnitario: l.precioUnitario,
        descuento: round2(l.descLinea + descProporcionalGlobal),
        impuesto: impuestoLinea,
        total: round2(baseFinal + impuestoLinea),
      };
    });
    const total = round2(subtotal + impuestoTotal);

    // ── Persistencia transaccional (con reintento ante colisión de folio) ──
    let venta: VentaConRelaciones | undefined;
    let ultimoError: unknown;

    for (let intento = 0; intento < 4 && !venta; intento++) {
      try {
        venta = await prisma.$transaction(async (tx) => {
          for (const [productoId, cantidad] of cantidades) {
            const disponible = await getBranchStock(tx, productoId, input.sucursalId);
            if (disponible < cantidad) {
              throw conflict(
                `Stock insuficiente para "${porId.get(productoId)!.nombre}" (disponible: ${disponible}, solicitado: ${cantidad})`
              );
            }
          }

          const count = await tx.venta.count();
          const folio = `V-${1000 + count + 1 + intento}`;

          const cabecera = await repo.createVenta(tx, {
            folio,
            cliente: input.cliente,
            sucursalId: input.sucursalId,
            usuarioId,
            metodoPagoId: input.metodoPagoId,
            moneda: input.moneda,
            tasaCambio: input.tasaCambio ?? 1,
            subtotal,
            descuento: descuentoTotal,
            impuesto: impuestoTotal,
            total,
            estado: "COMPLETADA",
          });

          await repo.createDetalles(
            tx,
            lineas.map((l) => ({
              ventaId: cabecera.id,
              productoId: l.productoId,
              nombreSnapshot: l.nombreSnapshot,
              cantidad: l.cantidad,
              precioUnitario: l.precioUnitario,
              descuento: l.descuento,
              impuesto: l.impuesto,
              total: l.total,
            }))
          );

          for (const [productoId, cantidad] of cantidades) {
            await incrementStock(tx, productoId, input.sucursalId, -cantidad);
            await tx.movimientoInventario.create({
              data: {
                productoId,
                tipo: "SALIDA",
                cantidad,
                motivo: `Venta ${folio}`,
                referencia: folio,
                sucursalOrigenId: input.sucursalId,
                usuarioId,
              },
            });
          }

          return tx.venta.findUniqueOrThrow({ where: { id: cabecera.id }, include: ventaInclude });
        });
      } catch (error) {
        ultimoError = error;
        if (isUniqueError(error)) continue;
        throw error;
      }
    }

    if (!venta) {
      throw ultimoError instanceof Error
        ? ultimoError
        : conflict("No se pudo registrar la venta, inténtalo de nuevo");
    }

    await recordAudit(prisma, {
      usuarioId,
      accion: "CREAR",
      entidad: "Venta",
      entidadId: venta.id,
      datosDespues: { folio: venta.folio, total, items: lineas.length },
      ip,
    });

    return toDto(venta);
  },

  /** Anula una venta y revierte el stock (todo o nada). */
  async anular(id: string, motivo: string, usuarioId: string, ip?: string) {
    const venta = await repo.findById(id);
    if (!venta) throw notFound("Venta no encontrada");
    if (venta.estado === "ANULADA") throw conflict("La venta ya está anulada");

    const actualizada = await prisma.$transaction(async (tx) => {
      for (const detalle of venta.detalles) {
        await incrementStock(tx, detalle.productoId, venta.sucursalId, detalle.cantidad);
        await tx.movimientoInventario.create({
          data: {
            productoId: detalle.productoId,
            tipo: "ENTRADA",
            cantidad: detalle.cantidad,
            motivo: `Anulación de venta ${venta.folio}`,
            referencia: venta.folio,
            sucursalDestinoId: venta.sucursalId,
            usuarioId,
          },
        });
      }
      return repo.updateAnulada(tx, id, {
        estado: "ANULADA",
        motivoAnulacion: motivo,
        anuladaAt: new Date(),
        anuladaPor: { connect: { id: usuarioId } },
      });
    });

    await recordAudit(prisma, {
      usuarioId,
      accion: "ANULAR",
      entidad: "Venta",
      entidadId: id,
      datosAntes: { estado: venta.estado },
      datosDespues: { estado: "ANULADA", motivo },
      ip,
    });

    return toDto(actualizada);
  },

  /** Datos del comprobante/factura (empresa + venta). */
  async comprobante(id: string) {
    const venta = await repo.findById(id);
    if (!venta) throw notFound("Venta no encontrada");

    const empresa = await prisma.configuracion.upsert({
      where: { id: "singleton" },
      update: {},
      create: { id: "singleton" },
    });

    return {
      empresa: {
        nombre: empresa.empresaNombre,
        rif: empresa.rif,
        direccion: empresa.direccion,
        telefono: empresa.telefono,
      },
      comprobante: toDto(venta),
    };
  },
};
