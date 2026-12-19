import type { Prisma } from "@prisma/client";
import { prisma } from "../../db/prisma";

export const categoriaRepository = {
  list: (where: Prisma.CategoriaWhereInput, skip: number, take: number) =>
    Promise.all([
      prisma.categoria.findMany({
        where,
        skip,
        take,
        orderBy: { nombre: "asc" },
        include: { _count: { select: { productos: true } } },
      }),
      prisma.categoria.count({ where }),
    ]),
  findById: (id: string) => prisma.categoria.findUnique({ where: { id } }),
  findByNombre: (nombre: string) => prisma.categoria.findUnique({ where: { nombre } }),
  create: (data: Prisma.CategoriaCreateInput) => prisma.categoria.create({ data }),
  update: (id: string, data: Prisma.CategoriaUpdateInput) =>
    prisma.categoria.update({ where: { id }, data }),
  remove: (id: string) => prisma.categoria.delete({ where: { id } }),
  countProductos: (id: string) => prisma.producto.count({ where: { categoriaId: id } }),
};

export const marcaRepository = {
  list: (where: Prisma.MarcaWhereInput, skip: number, take: number) =>
    Promise.all([
      prisma.marca.findMany({
        where,
        skip,
        take,
        orderBy: { nombre: "asc" },
        include: { _count: { select: { productos: true, modelos: true } } },
      }),
      prisma.marca.count({ where }),
    ]),
  findById: (id: string) => prisma.marca.findUnique({ where: { id } }),
  findByNombre: (nombre: string) => prisma.marca.findUnique({ where: { nombre } }),
  create: (data: Prisma.MarcaCreateInput) => prisma.marca.create({ data }),
  update: (id: string, data: Prisma.MarcaUpdateInput) =>
    prisma.marca.update({ where: { id }, data }),
  remove: (id: string) => prisma.marca.delete({ where: { id } }),
  countProductos: (id: string) => prisma.producto.count({ where: { marcaId: id } }),
};

export const modeloRepository = {
  list: (where: Prisma.ModeloVehiculoWhereInput, skip: number, take: number) =>
    Promise.all([
      prisma.modeloVehiculo.findMany({
        where,
        skip,
        take,
        orderBy: { nombre: "asc" },
        include: {
          marca: { select: { id: true, nombre: true, pais: true } },
          _count: { select: { compatibilidades: true } },
        },
      }),
      prisma.modeloVehiculo.count({ where }),
    ]),
  findById: (id: string) => prisma.modeloVehiculo.findUnique({ where: { id } }),
  create: (data: Prisma.ModeloVehiculoCreateInput) => prisma.modeloVehiculo.create({ data }),
  update: (id: string, data: Prisma.ModeloVehiculoUpdateInput) =>
    prisma.modeloVehiculo.update({ where: { id }, data }),
  remove: (id: string) => prisma.modeloVehiculo.delete({ where: { id } }),
  countCompatibilidades: (id: string) =>
    prisma.productoCompatibilidad.count({ where: { modeloId: id } }),
};
