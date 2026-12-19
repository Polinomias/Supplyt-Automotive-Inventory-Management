import { z } from "zod";

export const updateConfiguracionSchema = z.object({
  empresaNombre: z.string().min(2).optional(),
  rif: z.string().nullish(),
  direccion: z.string().nullish(),
  telefono: z.string().nullish(),
  monedaBase: z.enum(["USD", "BS"]).optional(),
  tasaCambio: z.coerce.number().positive("La tasa de cambio debe ser mayor a 0").optional(),
  umbralStockMinimo: z.coerce.number().int().min(0).optional(),
});

export const setTasaCambioSchema = z.object({
  tasaCambio: z.coerce.number().positive("La tasa de cambio debe ser mayor a 0"),
});

export type UpdateConfiguracionInput = z.infer<typeof updateConfiguracionSchema>;
