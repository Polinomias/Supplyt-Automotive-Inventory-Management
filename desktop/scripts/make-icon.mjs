// Convierte el logo del programa (../public/logo.jpg) en un icono .ico de
// Windows con varios tamaños, listo para electron-builder (build/icon.ico),
// y genera el favicon PNG de la web (public/favicon.png).
// Uso: node scripts/make-icon.mjs
import sharp from "sharp";
import pngToIco from "png-to-ico";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const logoPath = path.resolve(here, "..", "..", "public", "logo.jpg");
const outDir = path.resolve(here, "..", "build");
await mkdir(outDir, { recursive: true });

// Se recorta a un cuadrado centrado (fit: cover) y se escala a cada tamaño.
const sizes = [16, 24, 32, 48, 64, 128, 256];
const pngs = [];
for (const size of sizes) {
  pngs.push(await sharp(logoPath).resize(size, size, { fit: "cover" }).png().toBuffer());
}

const ico = await pngToIco(pngs);
await writeFile(path.join(outDir, "icon.ico"), ico);

// Favicon para el navegador integrado y la web.
await writeFile(
  path.resolve(here, "..", "..", "public", "favicon.png"),
  await sharp(logoPath).resize(64, 64, { fit: "cover" }).png().toBuffer(),
);

console.log(`Icono generado: ${path.relative(path.resolve(here, "..", ".."), path.join(outDir, "icon.ico"))} (${sizes.join(", ")} px) y public/favicon.png`);
