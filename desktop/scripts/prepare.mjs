// Copia el build web (../dist) dentro de desktop/renderer, que es lo que
// empaqueta Electron. Así el proyecto web no necesita saber nada de Electron.
import { cp, mkdir, rm } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "..", "..");
const dist = path.join(root, "dist");
const target = path.resolve(here, "..", "renderer");

if (!existsSync(dist)) {
  console.error("No existe dist/. Ejecuta primero `npm run build` en la raíz del proyecto.");
  process.exit(1);
}

await rm(target, { recursive: true, force: true });
await mkdir(target, { recursive: true });
await cp(dist, target, { recursive: true });

// El manual PDF se genera aparte (`npm run manual`). Se copia siempre la
// versión de docs/ para que el ejecutable lleve la última aunque el build web
// se haya hecho antes de regenerarlo.
const manual = path.join(root, "docs", "Manual-Supply.pdf");
if (existsSync(manual)) {
  await cp(manual, path.join(target, "Manual-Supply.pdf"));
}

console.log(`Render copiado a ${path.relative(root, target)}`);
