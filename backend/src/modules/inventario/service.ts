import type { Prisma } from "@prisma/client";
import { prisma } from "../../db/prisma";
import { recordAudit } from "../../shared/audit";
import { conflict, notFound } from "../../shared/errors";
import { paginated, toSkipTake, type PaginationInput } from "../../shared/http";
import { num } from "../../shared/numbers";
import { computeEstado } from "../../shared/stock";
import { getBranchStock, incrementStock, setStock } from "../../shared/stockOps";
import {
  inventarioRepository as repo,
  type MovimientoConRelaciones,
} from "./repository";
import type { CreateMovimientoInput } from "./schema";

function toMovimientoDto(m: MovimientoConRelaciones) {
  return {
    id: m.id,
    tipo: m.tipo,
    cantidad: m.cantidad,
    motivo: m.motivo,
    referencia: m.referencia,
    fecha: m.createdAt,
    producto: m.producto,
    sucursalOrigen: m.sucursalOrigen,
    sucursalDestino: m.sucursalDestino,
    usuario: m.usuario,
  };
}

async function ensureSucursal(id: string): Promise<void> {
  const sucursal = await prisma.sucursal.findUnique({
    where: { id },
    select: { id: true },
  });
  if (!sucursal) throw notFound(`Sucursal ${id} no encontrada`);
}

export const inventarioService = {
  async listMovimientos(
    query: PaginationInput & {
      productoId?: string;
      sucursalId?: string;
      tipo?: string;
      desde?: string;
      hasta?: string;
    }
  ) {
    const where: Prisma.MovimientoInventarioWhereInput = {};
    if (query.productoId) where.productoId = query.productoId;
    if (query.tipo) where.tipo = query.tipo;
    if (query.sucursalId) {
      where.OR = [
        { sucursalOrigenId: query.sucursalId },
        { sucursalDestinoId: query.sucursalId },
      ];
    }
    if (query.desde || query.hasta) {
      where.createdAt = {
        ...(query.desde ? { gte: new Date(query.desde) } : {}),
        ...(query.hasta ? { lte: new Date(query.hasta) } : {}),
      };
    }

    const { skip, take } = toSkipTake(query.page, query.pageSize);
    const [rows, total] = await repo.listMovimientos(where, skip, take);
    return paginated(rows.map(toMovimientoDto), total, query.page, query.pageSize);
  },

  /** Stock actual por producto y sucursal. */
  async stock(query: PaginationInput & { sucursalId?: string; q?: string }) {
    const where: Prisma.ProductoSucursalWhereInput = { producto: { activo: true } };
    if (query.sucursalId) where.sucursalId = query.sucursalId;
    if (query.q) {
      where.producto = {
        activo: true,
        OR: [{ nombre: { contains: query.q } }, { sku: { contains: query.q } }],
      };
    }

    const { skip, take } = toSkipTake(query.page, query.pageSize);
    const [rows, total] = await repo.stockRows(where, skip, take);
    const data = rows.map((r) => ({
      productoId: r.producto.id,
      sku: r.producto.sku,
      nombre: r.producto.nombre,
      precioVenta: num(r.producto.precioVenta),
      stockMinimo: r.producto.stockMinimo,
      sucursalId: r.sucursal.id,
      sucursal: r.sucursal.nombre,
      stock: r.stock,
      estado: computeEstado(r.stock, r.producto.stockMinimo),
    }));
    return paginated(data, total, query.page, query.pageSize);
  },

  async get(id: string) {
    const movimiento = await prisma.movimientoInventario.findUnique({
      where: { id },
      include: {
        producto: { select: { id: true, nombre: true, sku: true } },
        sucursalOrigen: { select: { id: true, nombre: true } },
        sucursalDestino: { select: { id: true, nombre: true } },
        usuario: { select: { id: true, nombre: true } },
      },
    });
    if (!movimiento) throw notFound("Movimiento no encontrado");
    return toMovimientoDto(movimiento);
  },

  async crearMovimiento(input: CreateMovimientoInput, usuarioId: string, ip?: string) {
    const producto = await repo.findProducto(input.productoId);
    if (!producto) throw notFound("Producto no encontrado");

    const sucursalId = input.sucursalId;
    const origenId = input.sucursalOrigenId;
    const destinoId = input.sucursalDestinoId;

    const movimiento = await prisma.$transaction(async (tx) => {
      switch (input.tipo) {
        case "ENTRADA": {
          await ensureSucursal(sucursalId!);
          await incrementStock(tx, input.productoId, sucursalId!, input.cantidad);
          return repo.createMovimiento(tx, {
            productoId: input.productoId,
            tipo: "ENTRADA",
            cantidad: input.cantidad,
            motivo: input.motivo ?? "Entrada de mercancía",
            referencia: input.referencia ?? null,
            sucursalDestinoId: sucursalId!,
            usuarioId,
          });
        }

        case "SALIDA": {
          await ensureSucursal(sucursalId!);
          const disponible = await getBranchStock(tx, input.productoId, sucursalId!);
          if (disponible < input.cantidad) {
            throw conflict(
              `Stock insuficiente en la sucursal (disponible: ${disponible}, solicitado: ${input.cantidad})`
            );
          }
          await incrementStock(tx, input.productoId, sucursalId!, -input.cantidad);
          return repo.createMovimiento(tx, {
            productoId: input.productoId,
            tipo: "SALIDA",
            cantidad: input.cantidad,
            motivo: input.motivo ?? "Salida de mercancía",
            referencia: input.referencia ?? null,
            sucursalOrigenId: sucursalId!,
            usuarioId,
          });
        }

        case "AJUSTE": {
          await ensureSucursal(sucursalId!);
          const anterior = await getBranchStock(tx, input.productoId, sucursalId!);
          await setStock(tx, input.productoId, sucursalId!, input.cantidad);
          return repo.createMovimiento(tx, {
            productoId: input.productoId,
            tipo: "AJUSTE",
            cantidad: input.cantidad,
            motivo: input.motivo ?? `Ajuste de inventario (stock anterior: ${anterior})`,
            referencia: input.referencia ?? null,
            sucursalDestinoId: sucursalId!,
            usuarioId,
          });
        }

        case "TRANSFERENCIA": {
          await Promise.all([ensureSucursal(origenId!), ensureSucursal(destinoId!)]);
          const disponible = await getBranchStock(tx, input.productoId, origenId!);
          if (disponible < input.cantidad) {
            throw conflict(
              `Stock insuficiente en la sucursal de origen (disponible: ${disponible}, solicitado: ${input.cantidad})`
            );
          }
          await incrementStock(tx, input.productoId, origenId!, -input.cantidad);
          await incrementStock(tx, input.productoId, destinoId!, input.cantidad);
          return repo.createMovimiento(tx, {
            productoId: input.productoId,
            tipo: "TRANSFERENCIA",
            cantidad: input.cantidad,
            motivo: input.motivo ?? "Transferencia entre sucursales",
            referencia: input.referencia ?? null,
            sucursalOrigenId: origenId!,
            sucursalDestinoId: destinoId!,
            usuarioId,
          });
        }

        default:
          throw conflict("Tipo de movimiento no soportado");
      }
    });

    await recordAudit(prisma, {
      usuarioId,
      accion: "MOVIMIENTO_INVENTARIO",
      entidad: "MovimientoInventario",
      entidadId: movimiento.id,
      datosDespues: toMovimientoDto(movimiento),
      ip,
    });

    return toMovimientoDto(movimiento);
  },
};
