import { prisma } from "../../db/prisma";
import { recordAudit } from "../../shared/audit";
import { conflict, notFound } from "../../shared/errors";
import { paginated, toSkipTake } from "../../shared/http";
import type { z } from "zod";
import { categoriaRepository, marcaRepository, modeloRepository } from "./repository";
import {
  createCategoriaSchema,
  createMarcaSchema,
  createModeloSchema,
  updateCategoriaSchema,
  updateMarcaSchema,
  updateModeloSchema,
} from "./schema";

type CreateCategoria = z.infer<typeof createCategoriaSchema>;
type UpdateCategoria = z.infer<typeof updateCategoriaSchema>;
type CreateMarca = z.infer<typeof createMarcaSchema>;
type UpdateMarca = z.infer<typeof updateMarcaSchema>;
type CreateModelo = z.infer<typeof createModeloSchema>;
type UpdateModelo = z.infer<typeof updateModeloSchema>;

const listArgs = (page: number, pageSize: number) => toSkipTake(page, pageSize);

export const categoriaService = {
  async list(page: number, pageSize: number, q?: string) {
    const where = q ? { nombre: { contains: q } } : {};
    const { skip, take } = listArgs(page, pageSize);
    const [rows, total] = await categoriaRepository.list(where, skip, take);
    const data = rows.map((c) => ({
      id: c.id,
      nombre: c.nombre,
      descripcion: c.descripcion,
      productos: c._count.productos,
    }));
    return paginated(data, total, page, pageSize);
  },

  async create(input: CreateCategoria, actorId?: string) {
    await ensureUnique("categoria", input.nombre);
    const created = await categoriaRepository.create({
      nombre: input.nombre,
      descripcion: input.descripcion ?? null,
    });
    await recordAudit(prisma, { usuarioId: actorId, accion: "CREAR", entidad: "Categoria", entidadId: created.id, datosDespues: created });
    return { ...created, productos: 0 };
  },

  async update(id: string, input: UpdateCategoria, actorId?: string) {
    const before = await categoriaRepository.findById(id);
    if (!before) throw notFound("Categoría no encontrada");
    if (input.nombre && input.nombre !== before.nombre) await ensureUnique("categoria", input.nombre);
    const updated = await categoriaRepository.update(id, {
      nombre: input.nombre,
      descripcion: input.descripcion,
    });
    await recordAudit(prisma, { usuarioId: actorId, accion: "ACTUALIZAR", entidad: "Categoria", entidadId: id, datosAntes: before, datosDespues: updated });
    return updated;
  },

  async remove(id: string, actorId?: string) {
    const categoria = await categoriaRepository.findById(id);
    if (!categoria) throw notFound("Categoría no encontrada");
    if ((await categoriaRepository.countProductos(id)) > 0) {
      throw conflict("No se puede eliminar: la categoría tiene productos asociados");
    }
    await categoriaRepository.remove(id);
    await recordAudit(prisma, { usuarioId: actorId, accion: "ELIMINAR", entidad: "Categoria", entidadId: id, datosAntes: categoria });
    return { id };
  },
};

export const marcaService = {
  async list(page: number, pageSize: number, q?: string) {
    const where = q ? { nombre: { contains: q } } : {};
    const { skip, take } = listArgs(page, pageSize);
    const [rows, total] = await marcaRepository.list(where, skip, take);
    const data = rows.map((m) => ({
      id: m.id,
      nombre: m.nombre,
      pais: m.pais,
      productos: m._count.productos,
      modelos: m._count.modelos,
    }));
    return paginated(data, total, page, pageSize);
  },

  async create(input: CreateMarca, actorId?: string) {
    await ensureUnique("marca", input.nombre);
    const created = await marcaRepository.create({ nombre: input.nombre, pais: input.pais ?? null });
    await recordAudit(prisma, { usuarioId: actorId, accion: "CREAR", entidad: "Marca", entidadId: created.id, datosDespues: created });
    return { ...created, productos: 0, modelos: 0 };
  },

  async update(id: string, input: UpdateMarca, actorId?: string) {
    const before = await marcaRepository.findById(id);
    if (!before) throw notFound("Marca no encontrada");
    if (input.nombre && input.nombre !== before.nombre) await ensureUnique("marca", input.nombre);
    const updated = await marcaRepository.update(id, { nombre: input.nombre, pais: input.pais });
    await recordAudit(prisma, { usuarioId: actorId, accion: "ACTUALIZAR", entidad: "Marca", entidadId: id, datosAntes: before, datosDespues: updated });
    return updated;
  },

  async remove(id: string, actorId?: string) {
    const marca = await marcaRepository.findById(id);
    if (!marca) throw notFound("Marca no encontrada");
    if ((await marcaRepository.countProductos(id)) > 0) {
      throw conflict("No se puede eliminar: la marca tiene productos asociados");
    }
    await marcaRepository.remove(id);
    await recordAudit(prisma, { usuarioId: actorId, accion: "ELIMINAR", entidad: "Marca", entidadId: id, datosAntes: marca });
    return { id };
  },
};

export const modeloService = {
  async list(page: number, pageSize: number, q?: string, marcaId?: string) {
    const where: { nombre?: { contains: string }; marcaId?: string } = {};
    if (q) where.nombre = { contains: q };
    if (marcaId) where.marcaId = marcaId;
    const { skip, take } = listArgs(page, pageSize);
    const [rows, total] = await modeloRepository.list(where, skip, take);
    const data = rows.map((row) => ({
      id: row.id,
      nombre: row.nombre,
      anioDesde: row.anioDesde,
      anioHasta: row.anioHasta,
      marca: row.marca,
      productos: row._count.compatibilidades,
    }));
    return paginated(data, total, page, pageSize);
  },

  async create(input: CreateModelo, actorId?: string) {
    const marca = await marcaRepository.findById(input.marcaId);
    if (!marca) throw notFound("La marca indicada no existe");
    const created = await modeloRepository.create({
      nombre: input.nombre,
      anioDesde: input.anioDesde ?? null,
      anioHasta: input.anioHasta ?? null,
      marca: { connect: { id: input.marcaId } },
    });
    await recordAudit(prisma, { usuarioId: actorId, accion: "CREAR", entidad: "ModeloVehiculo", entidadId: created.id, datosDespues: created });
    return created;
  },

  async update(id: string, input: UpdateModelo, actorId?: string) {
    const before = await modeloRepository.findById(id);
    if (!before) throw notFound("Modelo no encontrado");
    const updated = await modeloRepository.update(id, {
      nombre: input.nombre,
      anioDesde: input.anioDesde,
      anioHasta: input.anioHasta,
      marca: input.marcaId ? { connect: { id: input.marcaId } } : undefined,
    });
    await recordAudit(prisma, { usuarioId: actorId, accion: "ACTUALIZAR", entidad: "ModeloVehiculo", entidadId: id, datosAntes: before, datosDespues: updated });
    return updated;
  },

  async remove(id: string, actorId?: string) {
    const modelo = await modeloRepository.findById(id);
    if (!modelo) throw notFound("Modelo no encontrado");
    if ((await modeloRepository.countCompatibilidades(id)) > 0) {
      throw conflict("No se puede eliminar: hay productos compatibles con este modelo");
    }
    await modeloRepository.remove(id);
    await recordAudit(prisma, { usuarioId: actorId, accion: "ELIMINAR", entidad: "ModeloVehiculo", entidadId: id, datosAntes: modelo });
    return { id };
  },
};

async function ensureUnique(kind: "categoria" | "marca", nombre: string) {
  const repo = kind === "categoria" ? categoriaRepository : marcaRepository;
  if (await repo.findByNombre(nombre)) {
    throw conflict(`Ya existe una ${kind} con el nombre "${nombre}"`);
  }
}
