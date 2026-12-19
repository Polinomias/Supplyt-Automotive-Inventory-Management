import { prisma } from "../../db/prisma";

const SINGLETON_ID = "singleton";

export const configuracionRepository = {
  get: () =>
    prisma.configuracion.upsert({
      where: { id: SINGLETON_ID },
      update: {},
      create: { id: SINGLETON_ID },
    }),

  update: (data: {
    empresaNombre?: string;
    rif?: string | null;
    direccion?: string | null;
    telefono?: string | null;
    monedaBase?: string;
    tasaCambio?: number;
    umbralStockMinimo?: number;
  }) =>
    prisma.configuracion.upsert({
      where: { id: SINGLETON_ID },
      update: data,
      create: { id: SINGLETON_ID, ...data },
    }),
};
