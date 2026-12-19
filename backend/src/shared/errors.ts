import type { FastifyError, FastifyReply, FastifyRequest } from "fastify";
import { Prisma } from "@prisma/client";
import { ZodError } from "zod";

/** Error de aplicación con código HTTP y código de negocio. */
export class AppError extends Error {
  statusCode: number;
  code: string;
  details?: unknown;

  constructor(statusCode: number, code: string, message: string, details?: unknown) {
    super(message);
    this.name = "AppError";
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }
}

export const badRequest = (message: string, details?: unknown) =>
  new AppError(400, "BAD_REQUEST", message, details);
export const unauthorized = (message = "No autenticado") =>
  new AppError(401, "UNAUTHORIZED", message);
export const forbidden = (message = "No tienes permiso para esta acción") =>
  new AppError(403, "FORBIDDEN", message);
export const notFound = (message = "Recurso no encontrado") =>
  new AppError(404, "NOT_FOUND", message);
export const conflict = (message: string, details?: unknown) =>
  new AppError(409, "CONFLICT", message, details);
export const unprocessable = (message: string, details?: unknown) =>
  new AppError(422, "VALIDATION_ERROR", message, details);

interface ErrorBody {
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
}

/** Manejador global de errores: unifica el formato de respuesta. */
export function errorHandler(
  error: FastifyError,
  request: FastifyRequest,
  reply: FastifyReply
): void {
  if (error instanceof AppError) {
    reply.status(error.statusCode).send(toBody(error.code, error.message, error.details));
    return;
  }

  if (error instanceof ZodError) {
    reply.status(422).send(toBody("VALIDATION_ERROR", "Datos de entrada inválidos", error.flatten()));
    return;
  }

  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === "P2002") {
      const target = (error.meta?.target as string[] | string | undefined) ?? "campo";
      reply.status(409).send(
        toBody("CONFLICT", `Ya existe un registro con el mismo valor en: ${Array.isArray(target) ? target.join(", ") : target}`)
      );
      return;
    }
    if (error.code === "P2025") {
      reply.status(404).send(toBody("NOT_FOUND", "El recurso solicitado no existe"));
      return;
    }
    if (error.code === "P2003") {
      reply.status(409).send(toBody("CONFLICT", "Operación bloqueada por una relación existente"));
      return;
    }
  }

  // Validación de esquema de Fastify (defensivo; normalmente validamos con Zod)
  if ((error as FastifyError).validation) {
    reply.status(400).send(toBody("BAD_REQUEST", error.message, (error as FastifyError).validation));
    return;
  }

  if (error.statusCode && error.statusCode < 500) {
    reply.status(error.statusCode).send(toBody(error.code ?? "ERROR", error.message));
    return;
  }

  request.log.error(error);
  reply.status(500).send(toBody("INTERNAL_ERROR", "Ocurrió un error inesperado en el servidor"));
}

function toBody(code: string, message: string, details?: unknown): ErrorBody {
  return { error: { code, message, ...(details !== undefined ? { details } : {}) } };
}
