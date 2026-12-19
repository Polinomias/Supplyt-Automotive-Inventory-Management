# Supply Inventario — versión de escritorio

Envoltorio de Electron que empaqueta el build web (`../dist`) como programa de
Windows. El proyecto web **no se toca**: esta carpeta es independiente.

## Requisitos

- El frontend compilado: `npm run build` en la raíz del proyecto.
- `npm install` dentro de `desktop/` (solo la primera vez).

## Comandos

| Comando | Qué hace |
| --- | --- |
| `npm run start` | Copia `../dist` y abre la app en Electron (sin empaquetar). |
| `npm run smoke` | Prueba automática de extremo a extremo (19 comprobaciones, incluida la verificación del administrador, el manual de usuario y el video del login al cerrar sesión) y limpieza de su rastro. |
| `npm run icon` | Regenera `build/icon.ico` y `../public/favicon.png` a partir de `../public/logo.jpg`. |
| `npm run manual` | Genera `../docs/Manual-Supply.pdf`, su copia para la app (`../public/Manual-Supply.pdf`) y la empaqueta en el ejecutable. |
| `npm run exe` | Genera **un único archivo** `release/Supply-Inventario-1.0.0.exe` (con el icono del programa). |
| `npm run exe:folder` | Genera la versión en carpeta (`release/Supply-Inventario-win32-x64/`). |

## Notas

- **Icono del programa**: `build/icon.ico` se genera con `npm run icon` desde el logo
  (`../public/logo.jpg`). electron-builder lo incrusta en el `.exe` (barra de tareas,
  explorador) y la ventana lo usa también en modo desarrollo.
- **Sesión al cerrar**: al cerrar el programa se cierra la sesión; al reabrirlo pide
  usuario y contraseña. El resto de los datos (inventario, ventas…) sí se conserva.
- **El `.exe` portable** se extrae a una carpeta temporal en cada arranque, así que
  tarda unos segundos más la primera vez.
- El menú de la app está en español (`Vista → Herramientas de desarrollo` para depurar).

## Cómo funciona

- `main.cjs` sirve los archivos de `renderer/` con un protocolo propio
  (`app://supply/...`). Así se evitan los problemas de CORS de `file://` con
  módulos ES y `localStorage` tiene un origen estable: **los datos de la app se
  conservan entre ejecuciones**.
- `scripts/prepare.mjs` copia `../dist` a `renderer/` y añade el manual PDF desde
  `../docs/Manual-Supply.pdf`.
- `scripts/make-manual.cjs` usa el motor de impresión de Electron (`printToPDF`)
  para convertir el manual HTML en PDF y deja una copia en `../public/`.
- El botón **Manual de usuario** (solo para el administrador) abre ese PDF con el
  visor del sistema desde una copia temporal, porque dentro del `.exe` va en el
  `app.asar` de solo lectura.

## Sobre el error `EPERM ... win-unpacked.tmp`

Ese error aparece al empaquetar y tiene dos orígenes posibles en este equipo:

1. **`electronDist` en `electron-builder.yml`** (la causa principal): apunta a
   `node_modules/electron/dist` para que electron-builder **copie** Electron en
   lugar de extraer el zip y renombrar el árbol completo. En este equipo ese
   rename falla con `EPERM` (bloqueo sobre la carpeta `locales`) y con
   `electronDist` desaparece. **No quitar esa línea.**
2. **El vigilante de archivos del servidor de desarrollo**: Vite vigilaba toda la
   carpeta del proyecto, incluida `desktop/`. Al extraer `win-unpacked.tmp` el
   watcher abría un handle sobre esa carpeta y el renombrado fallaba. Ya está
   corregido en `vite.config.ts` (se ignora `**/desktop/**`).
