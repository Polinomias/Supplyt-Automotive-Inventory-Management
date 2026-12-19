import type { AppNotification, NotificationKind, Product } from "../types";
import { getStockStatus } from "./stock";

/**
 * Clave única de una alerta. Un mismo repuesto puede tener a la vez una alerta
 * de "pocas existencias" y otra de "agotado", y ambas son independientes.
 */
export function notificationKey(productId: string, kind: NotificationKind) {
  return `${productId}:${kind}`;
}

/** Tipo de alerta que corresponde a unas existencias dadas, o null si está en nivel normal. */
export function kindForStock(stock: number): NotificationKind | null {
  const status = getStockStatus(stock);
  if (status === "out_of_stock") return "out";
  if (status === "low_stock") return "low";
  return null;
}

/** Título del aviso. Lo comparten la campana y las notificaciones emergentes. */
export function notificationText(kind: NotificationKind, productName: string) {
  return kind === "out" ? `${productName} se agotó` : `${productName} tiene pocas existencias`;
}

/** Detalle breve con el código y las existencias que había al generar el aviso. */
export function notificationDetail(sku: string, stock: number) {
  return stock === 0 ? `${sku} · sin existencias` : `${sku} · ${stock} piezas disponibles`;
}

/**
 * Detecta las alertas nuevas comparando el inventario actual con las que ya se
 * avisaron antes.
 *
 * `known` es el conjunto de claves ya notificadas y se actualiza en el sitio:
 * - se añade la clave al crear su aviso, para no repetirlo en cada render;
 * - se olvida la clave cuando el repuesto vuelve a estar en nivel normal o se
 *   elimina, de forma que si vuelve a bajar se avise otra vez.
 */
export function collectNewStockAlerts(
  products: Product[],
  known: Set<string>,
  makeId: () => string,
  now = Date.now(),
): AppNotification[] {
  const created: AppNotification[] = [];

  for (const product of products) {
    const kind = kindForStock(product.stock);
    if (!kind) continue;
    const key = notificationKey(product.id, kind);
    if (known.has(key)) continue;
    known.add(key);
    created.push({
      id: makeId(),
      productId: product.id,
      productName: product.name,
      sku: product.sku,
      kind,
      stock: product.stock,
      createdAt: now,
      read: false,
    });
  }

  for (const key of [...known]) {
    const productId = key.split(":")[0];
    const product = products.find((item) => item.id === productId);
    if (!product || kindForStock(product.stock) === null) known.delete(key);
  }

  return created;
}

/** Antigüedad del aviso en español, en formato corto ("ahora", "hace 5 min"...). */
export function timeAgo(timestamp: number, now = Date.now()) {
  const seconds = Math.max(0, Math.round((now - timestamp) / 1000));
  if (seconds < 45) return "ahora";
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `hace ${minutes} min`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `hace ${hours} h`;
  const days = Math.round(hours / 24);
  return days === 1 ? "hace 1 día" : `hace ${days} días`;
}
