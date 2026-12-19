// Genera docs/Manual-Supply.pdf a partir de docs/manual-supply.html usando el
// motor de impresión de Electron (Chromium), que respeta el CSS del documento
// (tablas, colores de fondo, saltos de página). Uso: npm run manual
const { app, BrowserWindow } = require("electron");
const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..", "..");
const htmlPath = path.join(root, "docs", "manual-supply.html");
const pdfPath = path.join(root, "docs", "Manual-Supply.pdf");
// Copia que viaja dentro de la app (Vite la publica y Electron la empaqueta).
const publicPdfPath = path.join(root, "public", "Manual-Supply.pdf");

app.disableHardwareAcceleration();
app.commandLine.appendSwitch("disable-gpu");

app
  .whenReady()
  .then(async () => {
    if (!fs.existsSync(htmlPath)) throw new Error(`No se encontró el documento HTML: ${htmlPath}`);

    const win = new BrowserWindow({
      show: false,
      width: 1000,
      height: 1400,
      webPreferences: { offscreen: false },
    });

    await win.loadFile(htmlPath);
    // Espera activa a que mermaid dibuje el diagrama ER (el SVG reemplaza al
    // texto de <div class="mermaid">). Tope de 20 s por si no hay conexión.
    const rendered = await win.webContents.executeJavaScript(
      `(() => new Promise((resolve) => {
        const hasSvg = () => Boolean(document.querySelector(".mermaid svg"));
        if (hasSvg()) return resolve(true);
        const deadline = Date.now() + 20000;
        const timer = setInterval(() => {
          if (hasSvg() || Date.now() > deadline) { clearInterval(timer); resolve(hasSvg()); }
        }, 200);
      }))()`,
      true,
    );
    console.log(`[manual] diagrama mermaid: ${rendered ? "renderizado" : "NO renderizado (sin conexión o error)"}`);
    // Pequeña espera para que se apliquen estilos y fuentes.
    await new Promise((resolve) => setTimeout(resolve, 600));

    const data = await win.webContents.printToPDF({
      printBackground: true,
      pageSize: "A4",
      margins: { marginType: "custom", top: 0.6, bottom: 0.6, left: 0.55, right: 0.55 },
    });

    fs.writeFileSync(pdfPath, data);
    fs.mkdirSync(path.dirname(publicPdfPath), { recursive: true });
    fs.copyFileSync(pdfPath, publicPdfPath);
    console.log(`PDF generado: ${path.relative(root, pdfPath)} (${data.length} bytes)`);
    console.log(`Copia para la app: ${path.relative(root, publicPdfPath)}`);
    app.exit(0);
  })
  .catch((error) => {
    console.error(`[manual] error: ${error.message}`);
    app.exit(1);
  });
