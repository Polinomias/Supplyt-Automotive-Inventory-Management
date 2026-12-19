import type { Prisma } from "@prisma/client";
import { prisma } from "../../db/prisma";
import { recordAudit } from "../../shared/audit";
import { conflict, notFound } from "../../shared/errors";
import { orderByOf, paginated, toSkipTake, type PaginationInput } from "../../shared/http";
import { num } from "../../shared/numbers";
import { computeEstado } from "../../shared/stock";
import { setStock } from "../../shared/stockOps";
import { productoInclude, productoRepository as repo, type ProductoConRelaciones } from "./repository";
import type { CreateProductoInput, UpdateProductoInput } from "./schema";

const SORTABLE = ["nombre", "precioVenta", "stockTotal", "createdAt", "sku"];
const ORDER_MAP: Record<string, string> = { fecha: "createdAt" };

function toDto(p: ProductoConRelaciones) {
  const stock = p.stockTotal;
  return {
    id: p.id,
    sku: p.sku,
    nombre: p.nombre,
    descripcion: p.descripcion,
    categoria: p.categoria,
    marca: p.marca,
    precioCosto: num(p.precioCosto),
    precioVenta: num(p.precioVenta),
    imagen: p.imagen,
    stockMinimo: p.stockMinimo,
    stock,
    estado: computeEstado(stock, p.stockMinimo),
    activo: p.activo,
    sucursales: p.stocks.map((s) => ({
      sucursalId: s.sucursal.id,
      sucursal: s.sucursal.nombre,
      stock: s.stock,
    })),
    compatibilidad: p.compatibilidades.map((c) => ({
      id: c.id,
      modeloId: c.modelo.id,
      marca: c.modelo.marca.nombre,
      modelo: c.modelo.nombre,
      anioDesde: c.modelo.anioDesde,
      anioHasta: c.modelo.anioHasta,
    })),
  };
}

const F = prisma.producto.fields;

function estadoFilter(estado: string): Prisma.ProductoWhereInput {
  switch (estado) {
    case "out_of_stock":
      return { stockTotal: { lte: 0 } };
    case "low_stock":
      return { stockTotal: { gt: 0, lte: F.stockMinimo } };
    case "in_stock":
      return { stockTotal: { gt: F.stockMinimo } };
    default:
      return {};
  }
}

export const productoService = {
  async list(query: PaginationInput & Record<string, unknown>) {
    const q = query as PaginationInput & {
      q?: string;
      categoriaId?: string;
      marcaId?: string;
      sucursalId?: string;
      estado?: string;
      activo?: boolean;
      precioMin?: number;
      precioMax?: number;
    };

    const where: Prisma.ProductoWhereInput = {};
    if (q.q) {
      where.OR = [
        { nombre: { contains: q.q } },
        { sku: { contains: q.q } },
        { descripcion: { contains: q.q } },
      ];
    }
    if (q.categoriaId) where.categoriaId = q.categoriaId;
    if (q.marcaId) where.marcaId = q.marcaId;
    if (q.activo !== undefined) where.activo = q.activo;
    if (q.precioMin !== undefined || q.precioMax !== undefined) {
      where.precioVenta = {
        ...(q.precioMin !== undefined ? { gte: q.precioMin } : {}),
        ...(q.precioMax !== undefined ? { lte: q.precioMax } : {}),
      };
    }
    if (q.sucursalId) where.stocks = { some: { sucursalId: q.sucursalId } };
    if (q.estado) Object.assign(where, estadoFilter(q.estado));

    const { skip, take } = toSkipTake(q.page, q.pageSize);
    const sortField = q.sort ? ORDER_MAP[q.sort] ?? q.sort : undefined;
    const [rows, total] = await repo.list(
      where,
      skip,
      take,
      orderByOf(sortField, q.order, SORTABLE) as Prisma.ProductoOrderByWithRelationInput
    );
    return paginated(rows.map(toDto), total, q.page, q.pageSize);
  },

  async get(id: string) {
    const producto = await repo.findById(id);
    if (!producto) throw notFound("Producto no encontrado");
    return toDto(producto);
  },

  async create(input: CreateProductoInput, actorId?: string) {
    if (await repo.findBySku(input.sku)) {
      throw conflict(`Ya existe un producto con el SKU "${input.sku}"`);
    }

    const created = await prisma.$transaction(async (tx) => {
      const producto = await tx.producto.create({
        data: {
          sku: input.sku,
          nombre: input.nombre,
          descripcion: input.descripcion ?? null,
          categoria: { connect: { id: input.categoriaId } },
          marca: input.marcaId ? { connect: { id: input.marcaId } } : undefined,
          precioCosto: input.precioCosto,
          precioVenta: input.precioVenta,
          imagen: input.imagen ?? null,
          stockMinimo: input.stockMinimo,
          activo: input.activo,
        },
      });

      for (const item of input.stockInicial ?? []) {
        await setStock(tx, producto.id, item.sucursalId, item.stock);
      }
      for (const modeloId of input.compatibilidadIds ?? []) {
        await tx.productoCompatibilidad.create({ data: { productoId: producto.id, modeloId } });
      }
      return tx.producto.findUniqueOrThrow({ where: { id: producto.id }, include: productoInclude });
    });

    await recordAudit(prisma, {
      usuarioId: actorId,
      accion: "CREAR",
      entidad: "Producto",
      entidadId: created.id,
      datosDespues: toDto(created),
    });
    return toDto(created);
  },

  async update(id: string, input: UpdateProductoInput, actorId?: string) {
    const before = await repo.findById(id);
    if (!before) throw notFound("Producto no encontrado");

    if (input.sku && input.sku !== before.sku) {
      const existing = await repo.findBySku(input.sku);
      if (existing) throw conflict(`Ya existe un producto con el SKU "${input.sku}"`);
    }

    const updated = await repo.update(id, {
      sku: input.sku,
      nombre: input.nombre,
      descripcion: input.descripcion,
      categoria: input.categoriaId ? { connect: { id: input.categoriaId } } : undefined,
      marca: input.marcaId === undefined ? undefined : input.marcaId ? { connect: { id: input.marcaId } } : { disconnect: true },
      precioCosto: input.precioCosto,
      precioVenta: input.precioVenta,
      imagen: input.imagen,
      stockMinimo: input.stockMinimo,
      activo: input.activo,
    });

    await recordAudit(prisma, {
      usuarioId: actorId,
      accion: "ACTUALIZAR",
      entidad: "Producto",
      entidadId: id,
      datosAntes: toDto(before),
      datosDespues: toDto(updated),
    });
    return toDto(updated);
  },

  async remove(id: string, actorId?: string) {
    const producto = await repo.findById(id);
    if (!producto) throw notFound("Producto no encontrado");
    if ((await repo.countVentas(id)) > 0) {
      throw conflict("No se puede eliminar: el producto tiene ventas registradas. Desactívalo en su lugar.");
    }
    await repo.remove(id);
    await recordAudit(prisma, {
      usuarioId: actorId,
      accion: "ELIMINAR",
      entidad: "Producto",
      entidadId: id,
      datosAntes: toDto(producto),
    });
    return { id };
  },

  async addCompatibilidad(productoId: string, modeloId: string, actorId?: string) {
    if (!(await repo.findById(productoId))) throw notFound("Producto no encontrado");
    if (await repo.findCompatibilidad(productoId, modeloId)) {
      throw conflict("El producto ya es compatible con ese modelo");
    }
    await repo.addCompatibilidad(productoId, modeloId);
    await recordAudit(prisma, {
      usuarioId: actorId,
      accion: "ACTUALIZAR",
      entidad: "Producto",
      entidadId: productoId,
      datosDespues: { compatibilidadAgregada: modeloId },
    });
    return this.get(productoId);
  },

  async removeCompatibilidad(productoId: string, modeloId: string, actorId?: string) {
    if (!(await repo.findCompatibilidad(productoId, modeloId))) {
      throw notFound("El producto no tiene esa compatibilidad");
    }
    await repo.removeCompatibilidad(productoId, modeloId);
    await recordAudit(prisma, {
      usuarioId: actorId,
      accion: "ACTUALIZAR",
      entidad: "Producto",
      entidadId: productoId,
      datosDespues: { compatibilidadEliminada: modeloId },
    });
    return this.get(productoId);
  },

  /** Productos con stock bajo o agotado (alertas). */
  async alertas() {
    const [bajo, agotado] = await Promise.all([
      prisma.producto.findMany({
        where: { stockTotal: { gt: 0, lte: F.stockMinimo } },
        include: productoInclude,
        orderBy: { stockTotal: "asc" },
      }),
      prisma.producto.findMany({
        where: { stockTotal: { lte: 0 } },
        include: productoInclude,
        orderBy: { nombre: "asc" },
      }),
    ]);
    return {
      stockBajo: bajo.map(toDto),
      agotados: agotado.map(toDto),
      totales: { stockBajo: bajo.length, agotados: agotado.length },
    };
  },
};
