export type StockStatus = "in_stock" | "low_stock" | "out_of_stock";
export type Role = "Administrador" | "Vendedor" | "Almacenista";

export interface Product {
  id: string;
  sku: string;
  name: string;
  category: string;
  /** Marca del repuesto (fabricante de la pieza). */
  brand: string;
  compatibility: string;
  /** Año (o rango de años) del vehículo para el que sirve la pieza. */
  year?: string;
  /** Asesoría comercial: a quién va destinado y para qué sirve. */
  description?: string;
  /** Id del modelo de vehículo del catálogo al que pertenece la pieza. */
  modelId?: string;
  price: number;
  stock: number;
  minStock: number;
  branch: string;
  status: StockStatus;
  image?: string;
  /** Nombre de quien agregó el repuesto. Solo lo ve el administrador. */
  addedBy?: string;
  /** Fecha de alta en ISO. */
  addedAt?: string;
}

export interface SaleItem {
  productId: string;
  name: string;
  quantity: number;
  price: number;
}

export interface Sale {
  id: string;
  date: string;
  /** Momento real del registro en ISO. Las ventas antiguas no lo tienen. */
  recordedAt?: string;
  customer: string;
  branch: string;
  paymentMethod: string;
  items: SaleItem[];
  subtotal: number;
  tax: number;
  total: number;
  status: "Completada" | "Pendiente" | "Anulada";
}

export interface Branch {
  id: string;
  name: string;
  address: string;
  manager: string;
  phone: string;
  active: boolean;
  sales: number;
  stock: number;
}

export interface Tax {
  id: string;
  name: string;
  percentage: number;
  categories: string[];
  active: boolean;
}

export interface PaymentMethod {
  id: string;
  name: string;
  currency: "USD" | "Bs.";
  active: boolean;
}

export interface User {
  id: string;
  name: string;
  email: string;
  role: Role;
  /** Contraseña con la que el usuario inicia sesión (solo se guarda en este navegador). */
  password?: string;
  avatar?: string;
}

export interface InventoryMovement {
  id: string;
  productId: string;
  type: "Entrada" | "Salida";
  quantity: number;
  date: string;
  note: string;
}

export interface VehicleModel {
  id: string;
  name: string;
}

export interface VehicleBrand {
  id: string;
  name: string;
  country?: string;
  /** Logo de la marca como data URL. */
  logo?: string;
  models: VehicleModel[];
}

export interface Supplier {
  id: string;
  name: string;
  contact: string;
  phone: string;
  categories: string[];
  active: boolean;
}

/** Tipo de alerta de inventario. Cada tipo genera una notificación independiente. */
export type NotificationKind = "low" | "out";

/** Acciones del historial de inventario. */
export type InventoryHistoryAction = "crear" | "editar" | "duplicar" | "eliminar" | "ajuste" | "venta";

/**
 * Registro de una acción sobre el inventario: quién la hizo, cuándo y sobre qué
 * repuesto. Solo el administrador puede consultarlo.
 */
export interface InventoryHistoryEntry {
  id: string;
  /** Momento del evento en ISO. */
  at: string;
  /** Nombre del usuario que realizó la acción. */
  user: string;
  action: InventoryHistoryAction;
  /** Repuesto afectado. */
  product: string;
  /** Detalle breve: cantidades, variación, venta de origen... */
  detail?: string;
}

/**
 * Notificación de inventario. Se crea una sola vez por repuesto y por tipo, así
 * que "pocas existencias" y "agotado" quedan como avisos separados en el tiempo.
 */
export interface AppNotification {
  id: string;
  productId: string;
  productName: string;
  sku: string;
  kind: NotificationKind;
  /** Existencias en el momento en que se generó el aviso. */
  stock: number;
  createdAt: number;
  read: boolean;
}
