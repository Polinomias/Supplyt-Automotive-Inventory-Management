import { PrismaClient } from "@prisma/client";
import { env } from "../config/env";

/**
 * Cliente Prisma único (singleton) para toda la aplicación.
 * El proveedor (PostgreSQL o SQLite) depende del schema con el que
 * se generó el cliente; la URL se toma de DATABASE_URL.
 */
export const prisma = new PrismaClient({
  datasources: { db: { url: env.DATABASE_URL } },
  log: env.NODE_ENV === "development" ? ["warn", "error"] : ["error"],
});
