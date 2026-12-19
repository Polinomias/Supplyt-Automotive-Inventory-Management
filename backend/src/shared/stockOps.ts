import type { Db } from "./audit";

/**
 * Utilidades centrales para modificar stock. Mantienen sincronizados el
 * stock por sucursal (ProductoSucursal) y el total denormalizado del
 * producto (Producto.stockTotal), dentro de la transacción que se reciba.
 */

export async function getBranchStock(
  db: Db,
  productoId: string,
  sucursalId: string
): Promise<number> {
  const row = await db.productoSucursal.findUnique({
    where: { productoId_sucursalId: { productoId, sucursalId } },
  });
  return row?.stock ?? 0;
}

async function recomputeTotal(db: Db, productoId: string): Promise<number> {
  const agg = await db.productoSucursal.aggregate({
    _sum: { stock: true },
    where: { productoId },
  });
  const total = agg._sum.stock ?? 0;
  await db.producto.update({ where: { id: productoId }, data: { stockTotal: total } });
  return total;
}

/** Suma (o resta, con delta negativo) stock en una sucursal y recalcula el total. */
export async function incrementStock(
  db: Db,
  productoId: string,
  sucursalId: string,
  delta: number
): Promise<number> {
  const current = await getBranchStock(db, productoId, sucursalId);
  const next = current + delta;
  if (next < 0) {
    throw new Error(`Stock insuficiente en la sucursal para el producto ${productoId}`);
  }
  await db.productoSucursal.upsert({
    where: { productoId_sucursalId: { productoId, sucursalId } },
    update: { stock: next },
    create: { productoId, sucursalId, stock: next },
  });
  return recomputeTotal(db, productoId);
}

/** Fija el stock de una sucursal a un valor absoluto (ajuste) y recalcula el total. */
export async function setStock(
  db: Db,
  productoId: string,
  sucursalId: string,
  value: number
): Promise<number> {
  const safe = Math.max(0, Math.trunc(value));
  await db.productoSucursal.upsert({
    where: { productoId_sucursalId: { productoId, sucursalId } },
    update: { stock: safe },
    create: { productoId, sucursalId, stock: safe },
  });
  return recomputeTotal(db, productoId);
}

export { recomputeTotal };
