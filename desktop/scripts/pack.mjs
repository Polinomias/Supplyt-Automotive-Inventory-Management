// Empaqueta la app como programa de Windows con @electron/packager.
//
// Se usa este empaquetador en vez de electron-builder porque electron-builder
// extrae Electron a una carpeta temporal y luego la renombra; en este equipo
// el antivirus bloquea ese rename (EPERM) y el empaquetado falla siempre.
// @electron/packager copia los archivos directamente, sin renombrar nada.
import { packager } from "@electron/packager";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const appDir = path.resolve(here, "..");

const outputPaths = await packager({
  dir: appDir,
  name: "Supply-Inventario",
  executableName: "Supply-Inventario",
  platform: "win32",
  arch: "x64",
  out: path.join(appDir, "release"),
  overwrite: true,
  appVersion: "1.0.0",
  asar: false,
  prune: false,
  // El runtime no necesita node_modules: main.cjs solo usa Electron y el core de Node.
  ignore: [
    /^\/release($|\/)/,
    /^\/scripts($|\/)/,
    /^\/node_modules($|\/)/,
    /^\/electron-builder\.yml$/,
    /^\/package-lock\.json$/,
    /^\/\.gitignore$/,
  ],
  win32metadata: {
    CompanyName: "Supply",
    FileDescription: "Supply · Sistema de Inventario y Ventas",
    ProductName: "Supply Inventario",
    InternalName: "Supply-Inventario",
    OriginalFilename: "Supply-Inventario.exe",
  },
});

console.log("Empaquetado listo en:");
for (const outputPath of outputPaths) console.log(`  ${path.relative(appDir, outputPath)}`);
