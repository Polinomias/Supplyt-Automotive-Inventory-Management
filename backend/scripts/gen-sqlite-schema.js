/**
 * Genera prisma/schema.sqlite.prisma a partir de prisma/schema.prisma,
 * cambiando el datasource a SQLite (env DATABASE_URL_SQLITE).
 *
 * Así se mantiene una única fuente de verdad de los modelos.
 *   node scripts/gen-sqlite-schema.js
 */
const fs = require("node:fs");
const path = require("node:path");

const root = path.join(__dirname, "..");
const srcPath = path.join(root, "prisma", "schema.prisma");
const outPath = path.join(root, "prisma", "schema.sqlite.prisma");

let out = fs
  .readFileSync(srcPath, "utf8")
  .replace('provider = "postgresql"', 'provider = "sqlite"')
  .replace('url      = env("DATABASE_URL")', 'url      = env("DATABASE_URL_SQLITE")');

const header = [
  "// ───────────────────────────────────────────────────────────────",
  "//  Supply API — Esquema Prisma (SQLite) — variante sin PostgreSQL.",
  "//  ARCHIVO GENERADO. No editar a mano: modifica schema.prisma y",
  "//  ejecuta `pnpm run gen:sqlite-schema`.",
  "// ───────────────────────────────────────────────────────────────",
].join("\n");

out = out.replace(/^(?:\/\/.*\r?\n)+\r?\n/, header + "\n\n");

fs.writeFileSync(outPath, out, "utf8");
console.log("✔ prisma/schema.sqlite.prisma generado");
