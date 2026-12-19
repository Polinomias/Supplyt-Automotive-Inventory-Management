import type {
  Branch,
  PaymentMethod,
  Product,
  Sale,
  Tax,
  VehicleBrand,
  Supplier,
} from "../types";

// El inventario, las ventas y demás módulos arrancan vacíos para que puedas
// cargar la información real.
export const products: Product[] = [];

/** Crea una marca del catálogo con su logo por enlace y sus modelos. */
function brand(id: string, name: string, slug: string, models: string[]): VehicleBrand {
  return {
    id: `brand-${id}`,
    name,
    logo: `https://cdn.simpleicons.org/${slug}`,
    models: models.map((model) => ({
      id: `model-${id}-${model.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`,
      name: model,
    })),
  };
}

// Marcas y modelos base del catálogo de vehículos (logo por enlace).
export const vehicleBrands: VehicleBrand[] = [
  brand("toyota", "Toyota", "toyota", ["Corolla", "Hilux", "Yaris", "Camry", "Fortuner", "RAV4"]),
  brand("chevrolet", "Chevrolet", "chevrolet", ["Aveo", "Cruze", "Silverado", "Spark", "Captiva", "Onix"]),
  brand("ford", "Ford", "ford", ["Fiesta", "Focus", "Ranger", "Explorer", "Escape", "F-150"]),
  brand("hyundai", "Hyundai", "hyundai", ["Accent", "Elantra", "Tucson", "Santa Fe", "i10", "Grand i10"]),
  brand("kia", "Kia", "kia", ["Rio", "Sportage", "Cerato", "Sorento", "Picanto", "Forte"]),
  brand("nissan", "Nissan", "nissan", ["Sentra", "Versa", "Frontier", "X-Trail", "Kicks", "Patrol"]),
  brand("honda", "Honda", "honda", ["Civic", "Accord", "CR-V", "Fit", "Pilot", "HR-V"]),
  brand("volkswagen", "Volkswagen", "volkswagen", ["Golf", "Jetta", "Passat", "Tiguan", "Amarok", "Polo"]),
  brand("renault", "Renault", "renault", ["Logan", "Sandero", "Duster", "Clio", "Kangoo", "Captur"]),
  brand("mazda", "Mazda", "mazda", ["Mazda2", "Mazda3", "Mazda6", "CX-5", "CX-30", "BT-50"]),
];

export const suppliers: Supplier[] = [];

export const sales: Sale[] = [];

export const branches: Branch[] = [];

export const taxes: Tax[] = [];

export const paymentMethods: PaymentMethod[] = [];
