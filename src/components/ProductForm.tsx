import { useState } from "react";
import type { Product, VehicleBrand } from "../types";
import { Button, Field, Input, Select } from "./ui";
import { PRODUCT_CATEGORIES, generateSku } from "../lib/catalog";

export type ProductFormValues = {
  name: string;
  sku: string;
  brand: string;
  category: string;
  year: string;
  price: number;
  stock: number;
  modelId: string;
  compatibility: string;
};

/**
 * Formulario único para crear o editar repuestos. La marca y el modelo del
 * vehículo se toman del catálogo de Repuestos, y el código se genera solo.
 */
export default function ProductForm({ brands, products, product, defaultModelId, submitLabel = "Guardar producto", onCancel, onSubmit }: {
  brands: VehicleBrand[];
  products: Product[];
  product?: Product | null;
  defaultModelId?: string;
  submitLabel?: string;
  onCancel: () => void;
  onSubmit: (values: ProductFormValues) => void;
}) {
  const initialModelId = product?.modelId ?? defaultModelId ?? "";
  const initialBrand = brands.find((item) => item.models.some((model) => model.id === initialModelId));
  const [brandId, setBrandId] = useState(initialBrand?.id ?? "");
  const [modelId, setModelId] = useState(initialBrand ? initialModelId : "");
  const models = brands.find((item) => item.id === brandId)?.models ?? [];
  const sku = product?.sku ?? generateSku(products);

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const brand = brands.find((item) => item.id === brandId);
    const model = brand?.models.find((item) => item.id === modelId);
    if (!brand || !model) return;
    onSubmit({
      name: String(data.get("name")).trim(),
      sku,
      brand: String(data.get("brand")).trim(),
      category: String(data.get("category")),
      year: String(data.get("year") ?? "").trim(),
      price: Number(data.get("price")),
      stock: Number(data.get("stock")),
      modelId: model.id,
      compatibility: `${brand.name} ${model.name}`,
    });
  }

  return <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
    {!brands.length && <p className="rounded-xl bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-700 sm:col-span-2 dark:bg-amber-950/40 dark:text-amber-300">Primero crea una marca y un modelo en Repuestos para poder asociar el producto.</p>}

    <Field label="Nombre del repuesto" className="sm:col-span-2"><Input name="name" defaultValue={product?.name ?? ""} placeholder="Ej. Pastillas de freno delanteras" required/></Field>

    <Field label="Código" hint="Se genera automáticamente." className="sm:col-span-2"><Input value={sku} readOnly className="bg-slate-50 font-mono text-slate-500 dark:bg-neutral-800 dark:text-neutral-400"/></Field>

    <Field label="Marca del vehículo"><Select value={brandId} onChange={(event) => { setBrandId(event.target.value); setModelId(""); }} required><option value="" disabled>Selecciona una marca</option>{brands.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</Select></Field>
    <Field label="Modelo del vehículo"><Select value={modelId} onChange={(event) => setModelId(event.target.value)} required disabled={!brandId}><option value="" disabled>{brandId ? "Selecciona un modelo" : "Elige primero una marca"}</option>{models.map((model) => <option key={model.id} value={model.id}>{model.name}</option>)}</Select></Field>

    <Field label="Marca del repuesto"><Input name="brand" defaultValue={product?.brand ?? ""} placeholder="Ej. Bosch" required/></Field>
    <Field label="Categoría"><Select name="category" defaultValue={product?.category ?? ""} required><option value="" disabled>Selecciona una categoría</option>{PRODUCT_CATEGORIES.map((category) => <option key={category} value={category}>{category}</option>)}</Select></Field>

    <Field label="Año adecuado para vehículo" hint="Opcional. Admite rangos."><Input name="year" defaultValue={product?.year ?? ""} placeholder="Ej. 2015–2020"/></Field>
    <Field label="Precio USD"><Input name="price" type="number" step=".01" min="0" defaultValue={product?.price ?? ""} placeholder="0.00" required/></Field>

    <Field label="Stock"><Input name="stock" type="number" min="0" defaultValue={product?.stock ?? ""} placeholder="0" required/></Field>

    <div className="mt-2 flex justify-end gap-3 sm:col-span-2"><Button type="button" variant="secondary" onClick={onCancel}>Cancelar</Button><Button type="submit" disabled={!brands.length}>{submitLabel}</Button></div>
  </form>;
}
