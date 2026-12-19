// Proceso principal de Electron para Supply.
//
// El build web (Vite) se copia a ./renderer y se sirve a la ventana mediante un
// protocolo propio `app://supply/...`. Esto evita los problemas de CORS de
// `file://` con módulos ES y hace que localStorage tenga un origen estable,
// así los datos de la app se conservan entre ejecuciones.
const { app, BrowserWindow, Menu, dialog, protocol, session, shell } = require("electron");
const path = require("node:path");
const fs = require("node:fs");
const os = require("node:os");

const RENDERER = path.join(__dirname, "renderer");
const MANUAL_FILE = "Manual-Supply.pdf";
// La prueba avisa aquí cuando el botón del manual llega al proceso principal.
let openManualRequested = null;
const SMOKE = process.env.SMOKE_TEST === "1";
const SMOKE_LOG = process.env.SMOKE_LOG;
const APP_ID = "ve.supply.inventario";
// Cierra la sesión al terminar el programa, salvo cuando la salida es forzada.
let forcingExit = false;

// La prueba usa un perfil propio: nunca choca con la app real que el usuario
// pueda tener abierta (bloqueo de instancia única y caché) y no toca sus datos.
if (SMOKE) {
  app.setPath("userData", path.join(os.tmpdir(), "supply-smoke-profile"));
  // En Windows, una ventana tapada por otras se marca como "oculta" (oclusión
  // nativa): se pausan sus requestAnimationFrame y los gráficos de recharts no
  // terminan de pintarse. En la prueba interesa medir la app, no el z-order
  // del escritorio, así que se desactiva ese cálculo.
  app.commandLine.appendSwitch("disable-features", "CalculateNativeOcclusion");
}

// Descarga de la prueba: fuera del asar (el empaquetado es de solo lectura).
const SMOKE_DOWNLOAD = path.join(os.tmpdir(), "supply-smoke-report.pdf");

/** Salida de la prueba de humo: consola y, si se pide, también a un archivo. */
function smokeLog(line) {
  console.log(line);
  if (!SMOKE_LOG) return;
  try {
    fs.appendFileSync(SMOKE_LOG, `${line}\n`);
  } catch {
    // sin permisos de escritura: se ignora
  }
}

protocol.registerSchemesAsPrivileged([
  {
    scheme: "app",
    privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true },
  },
]);

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".avif": "image/avif",
  ".gif": "image/gif",
  ".ico": "image/x-icon",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".ttf": "font/ttf",
  ".txt": "text/plain; charset=utf-8",
  ".map": "application/json; charset=utf-8",
  ".pdf": "application/pdf",
  ".mp4": "video/mp4",
  ".webm": "video/webm",
};

/** Sirve los archivos de ./renderer; cualquier ruta desconocida devuelve index.html. */
async function serveRenderer(request) {
  const { pathname } = new URL(request.url);
  let relative = decodeURIComponent(pathname);
  if (!relative || relative === "/") relative = "/index.html";

  const target = path.normalize(path.join(RENDERER, relative));
  if (target !== RENDERER && !target.startsWith(RENDERER + path.sep)) {
    return new Response("Prohibido", { status: 403 });
  }

  try {
    const body = await fs.promises.readFile(target);
    const type = MIME[path.extname(target).toLowerCase()] ?? "application/octet-stream";
    return new Response(body, { headers: { "content-type": type } });
  } catch {
    // En la prueba, el PDF descargado se sirve desde la carpeta temporal.
    if (SMOKE && request.url.includes("_smoke-report.pdf")) {
      try {
        const downloaded = await fs.promises.readFile(SMOKE_DOWNLOAD);
        return new Response(downloaded, { headers: { "content-type": "application/pdf" } });
      } catch {
        // aún no existe: se responde 404 y la prueba reintenta
      }
    }
    try {
      const html = await fs.promises.readFile(path.join(RENDERER, "index.html"));
      return new Response(html, { headers: { "content-type": MIME[".html"] } });
    } catch {
      return new Response("No encontrado", { status: 404 });
    }
  }
}

function createMenu() {
  const template = [
    { label: "Archivo", submenu: [{ role: "quit", label: "Salir" }] },
    {
      label: "Editar",
      submenu: [
        { role: "undo", label: "Deshacer" },
        { role: "redo", label: "Rehacer" },
        { type: "separator" },
        { role: "cut", label: "Cortar" },
        { role: "copy", label: "Copiar" },
        { role: "paste", label: "Pegar" },
        { role: "selectAll", label: "Seleccionar todo" },
      ],
    },
    {
      label: "Vista",
      submenu: [
        { role: "reload", label: "Recargar" },
        { role: "forceReload", label: "Recargar de cero" },
        { role: "toggleDevTools", label: "Herramientas de desarrollo" },
        { type: "separator" },
        { role: "resetZoom", label: "Zoom normal" },
        { role: "zoomIn", label: "Acercar" },
        { role: "zoomOut", label: "Alejar" },
        { type: "separator" },
        { role: "togglefullscreen", label: "Pantalla completa" },
      ],
    },
    {
      label: "Ventana",
      submenu: [
        { role: "minimize", label: "Minimizar" },
        { role: "close", label: "Cerrar" },
      ],
    },
    {
      label: "Ayuda",
      submenu: [
        {
          label: "Acerca de Supply",
          click: (_item, win) =>
            dialog.showMessageBox(win, {
              type: "info",
              title: "Acerca de Supply",
              message: "Supply · Sistema de Inventario",
              detail: `Versión ${app.getVersion()}\nAplicación de escritorio para inventario, ventas y finanzas.`,
              buttons: ["Entendido"],
              noLink: true,
            }),
        },
      ],
    },
  ];

  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

/**
 * Manual de usuario: el PDF viaja dentro de la app (en el .exe queda dentro de
 * app.asar, que es de solo lectura). Se copia a una carpeta temporal real y se
 * abre con el visor de PDF del sistema, que permite leerlo, imprimirlo y
 * guardar una copia sin depender de internet.
 */
async function openManualPdf() {
  const source = path.join(RENDERER, MANUAL_FILE);
  // Nombre único: si el visor ya tiene abierta una copia, Windows no bloquea la
  // siguiente apertura y cada clic abre el manual actualizado.
  const target = path.join(app.getPath("temp"), `Supply-Manual-de-usuario-${Date.now()}.pdf`);
  try {
    await fs.promises.copyFile(source, target);
    if (SMOKE) {
      smokeLog(`[smoke] manual - PDF extraído y listo para abrir: ${target}`);
      if (openManualRequested) openManualRequested(target);
      return;
    }
    const error = await shell.openPath(target);
    if (error) smokeLog(`[manual] no se pudo abrir el PDF: ${error}`);
  } catch (error) {
    smokeLog(`[manual] error al abrir el manual: ${error.message}`);
  }
}

function createWindow() {
  const win = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1024,
    minHeight: 720,
    backgroundColor: "#0a0a0a",
    title: "Supply · Sistema de Inventario",
    icon: path.join(__dirname, "build", "icon.ico"),
    autoHideMenuBar: true,
    show: false,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false,
    },
  });

  // Al cerrar el programa se cierra la sesión: la siguiente vez pide usuario
  // y contraseña. Los demás datos (inventario, ventas...) sí se conservan.
  let sessionEnded = false;
  win.on("close", (event) => {
    if (sessionEnded || forcingExit) return;
    sessionEnded = true;
    event.preventDefault();
    let finished = false;
    const finish = () => {
      if (finished) return;
      finished = true;
      clearTimeout(guard);
      win.destroy();
    };
    const guard = setTimeout(finish, 1200);
    win.webContents
      .executeJavaScript(`localStorage.removeItem("supply_session"); localStorage.removeItem("supply.sessionUser"); true`, true)
      .then(finish)
      .catch(finish);
  });

  win.once("ready-to-show", () => win.show());

  // Los enlaces externos (por ejemplo los logos de marcas) abren el navegador.
  // El manual de usuario es la excepción: se extrae del paquete y se abre con
  // el visor de PDF del sistema.
  win.webContents.setWindowOpenHandler(({ url }) => {
    try {
      if (new URL(url).pathname === `/${MANUAL_FILE}`) {
        openManualPdf();
        return { action: "deny" };
      }
    } catch {
      // URL inválida: se trata como enlace externo normal.
    }
    shell.openExternal(url);
    return { action: "deny" };
  });
  win.webContents.on("will-navigate", (event, url) => {
    if (!url.startsWith("app://")) {
      event.preventDefault();
      shell.openExternal(url);
    }
  });

  win.loadURL("app://supply/index.html");
  return win;
}

if (!app.requestSingleInstanceLock()) {
  // En la app real ceder el paso es lo correcto; en la prueba es un error.
  if (SMOKE) {
    console.error("[smoke] ya hay otra instancia de la prueba corriendo");
    forcingExit = true;
    app.exit(2);
  } else {
    app.quit();
  }
} else {
  app.setAppUserModelId(APP_ID);

  app.on("second-instance", () => {
    const win = BrowserWindow.getAllWindows()[0];
    if (!win) return;
    if (win.isMinimized()) win.restore();
    win.focus();
  });

  app.whenReady().then(() => {
    protocol.handle("app", serveRenderer);
    createMenu();
    const win = createWindow();

    if (SMOKE) {
      let errors = 0;
      let phase = "boot";
      // Red de seguridad: la prueba siempre termina, aunque algo se cuelgue.
      // Salida directa: cierra la sesión solo si la app termina por sí misma.
      const forceExit = (code) => {
        forcingExit = true;
        app.exit(code);
      };
      const watchdog = setTimeout(() => {
        smokeLog("[smoke] TIMEOUT: la verificación no terminó a tiempo");
        forceExit(1);
      }, 120000);
      smokeLog(`[smoke] arrancando ${app.getName()} ${app.getVersion()} (electron ${process.versions.electron})`);
      win.webContents.on("render-process-gone", (_event, details) => {
        smokeLog(`[smoke] el renderer murió: ${details.reason}`);
        forceExit(1);
      });
      // Las descargas de la prueba se guardan fuera del renderer para que
      // funcionen igual en desarrollo y dentro del .exe (asar de solo lectura).
      session.defaultSession.on("will-download", (_event, item) => {
        item.setSavePath(SMOKE_DOWNLOAD);
      });
      // Sin restos de corridas anteriores: el PDF de la prueba debe generarse ahora.
      try { fs.rmSync(SMOKE_DOWNLOAD, { force: true }); } catch { /* se ignora */ }
      win.webContents.on("console-message", (...args) => {
        const detail =
          args[0] && typeof args[0] === "object" && "message" in args[0]
            ? args[0]
            : { level: args[1], message: args[2] };
        const isError = detail.level === "error" || detail.level === 3;
        if (isError) errors += 1;
        smokeLog(`[renderer:${isError ? "error" : detail.level}] ${detail.message}`);
      });
      win.webContents.on("did-fail-load", (_event, code, description, url) => {
        smokeLog(`[smoke] fallo de carga ${code} ${description} ${url}`);
        forceExit(1);
      });
      win.webContents.on("did-finish-load", () => {
        // 1ª carga: se siembran datos de prueba (sesión + inventario) y se recarga.
        // 2ª carga: la app arranca autenticada y se verifican los comportamientos.
        if (phase === "boot") {
          phase = "verify";
          const seed = `
            localStorage.clear();
            localStorage.setItem("supply_session", "active");
            localStorage.setItem("supply.sessionUser", JSON.stringify("u1"));
            localStorage.setItem("supply.users", JSON.stringify([
              { id: "u1", name: "Admin", email: "admin@supply.com", role: "Administrador", password: "supply2025" },
              { id: "u2", name: "Ana Vendedora", email: "vendedor@supply.com", role: "Vendedor", password: "vendedor2025" },
              { id: "u3", name: "Beto Almacenista", email: "almacenista@supply.com", role: "Almacenista", password: "almacen2025" }
            ]));
            const products = [
              { id: "p1", sku: "REP-0001", name: "Aceite 5W30", category: "Lubricantes", brand: "Mobil", compatibility: "Toyota Corolla", year: "2015-2020", price: 12, stock: 3, minStock: 5, branch: "Centro", status: "low_stock" },
              { id: "p2", sku: "REP-0002", name: "Pastilla de freno", category: "Frenos", brand: "Bosch", compatibility: "Toyota Corolla", year: "2015-2020", price: 20, stock: 8, minStock: 5, branch: "Centro", status: "low_stock" },
              { id: "p3", sku: "REP-0003", name: "Bujia de iridio", category: "Motor", brand: "NGK", compatibility: "Honda Civic", year: "2016-2021", price: 9, stock: 0, minStock: 5, branch: "Centro", status: "out_of_stock" }
            ];
            for (let i = 4; i <= 12; i++) {
              products.push({ id: "p" + i, sku: "REP-" + String(i).padStart(4, "0"), name: "Filtro de aire " + i, category: "Filtros", brand: "Wix", compatibility: "Toyota Corolla", year: "2015-2020", price: 15, stock: 50, minStock: 5, branch: "Centro", status: "in_stock" });
            }
            localStorage.setItem("supply.products", JSON.stringify(products));
            // Tasa BCV fija para la prueba: la interfaz la considera consultada hoy
            // y no depende de la red para verificar mensaje y calculadora.
            const fecha = Object.fromEntries(new Intl.DateTimeFormat("en-CA", { timeZone: "America/Caracas", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date()).map((p) => [p.type, p.value]));
            const hoy = fecha.year + "-" + fecha.month + "-" + fecha.day;
            localStorage.setItem("supply.exchangeRate", "919.8227");
            localStorage.setItem("supply.bcvRate", JSON.stringify({ rate: 919.8227, date: hoy, fetchedAt: new Date().toISOString() }));
            true`;
          // Se recarga solo cuando los datos ya están escritos (evitar la carrera).
          win.webContents.executeJavaScript(seed, true)
            .then(() => win.reload())
            .catch((error) => {
              smokeLog(`[smoke] fallo al sembrar datos: ${error.message}`);
              forceExit(1);
            });
          return;
        }
        if (phase !== "verify") return;
        phase = "done";
        setTimeout(async () => {
          try {
            const evalJs = (code) => win.webContents.executeJavaScript(code, true);
            // Simula la secuencia real de un clic de ratón/trackpad (pointerdown
            // antes que click). Los `.click()` simples no reproducen el fallo de
            // los menús en portal, donde el pointerdown cerraba el panel antes de
            // que se ejecutara la acción. Las pantallas táctiles no emitían este
            // pointerdown, por eso en ellas sí funcionaban los botones.
            const trackpadClick = (finder) => `(() => {
              const target = ${finder};
              if (!target) throw new Error("No se encontró el control para simular el clic con trackpad");
              target.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, cancelable: true, view: window, pointerType: "mouse" }));
              target.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, cancelable: true, view: window }));
              target.dispatchEvent(new PointerEvent("pointerup", { bubbles: true, cancelable: true, view: window, pointerType: "mouse" }));
              target.dispatchEvent(new MouseEvent("mouseup", { bubbles: true, cancelable: true, view: window }));
              target.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, view: window }));
            })()`;

            // 1. Notificaciones separadas: una por cada repuesto en nivel bajo y una por el agotado.
            const raw = await evalJs(`localStorage.getItem("supply.notifications") || "[]"`);
            const notifications = JSON.parse(raw);
            const kinds = notifications.map((item) => item.kind).sort().join(",");
            smokeLog(`[smoke] notificaciones creadas: ${notifications.length} (${kinds})`);
            if (kinds !== "low,low,out") throw new Error(`se esperaban alertas low, low y out, hay "${kinds}"`);

            // 2. Notificaciones emergentes visibles en pantalla.
            const toasts = await evalJs(`document.querySelectorAll(".toast-card").length`);
            smokeLog(`[smoke] notificaciones emergentes visibles: ${toasts}`);
            if (toasts !== 3) throw new Error(`se esperaban 3 notificaciones emergentes, hay ${toasts}`);

            // 3. Al abrir la campana, los avisos quedan leídos y el contador desaparece.
            const badgeBefore = await evalJs(`document.querySelector('[aria-label^="Notificaciones"]')?.textContent.trim() || ""`);
            await evalJs(`document.querySelector('[aria-label^="Notificaciones"]').click()`);
            await new Promise((resolve) => setTimeout(resolve, 400));
            const badgeAfter = await evalJs(`document.querySelector('[aria-label^="Notificaciones"]')?.textContent.trim() || ""`);
            smokeLog(`[smoke] contador de la campana: "${badgeBefore}" -> "${badgeAfter}"`);
            if (badgeBefore !== "3") throw new Error(`la campana no mostraba 3 avisos (mostraba "${badgeBefore}")`);
            if (badgeAfter) throw new Error("la campana sigue mostrando el contador tras abrirla");
            await evalJs(`document.querySelector('[aria-label^="Notificaciones"]').click()`);
            await new Promise((resolve) => setTimeout(resolve, 300));

            // 4. Mismo repuesto: "pocas existencias" y luego "agotado" dejan DOS avisos separados.
            await evalJs(`[...document.querySelectorAll("aside nav button")].find((b) => b.textContent.includes("Inventario")).click()`);
            await new Promise((resolve) => setTimeout(resolve, 500));
            await evalJs(`document.querySelector('[aria-label="Opciones de Pastilla de freno"]').click()`);
            await new Promise((resolve) => setTimeout(resolve, 400));
            await evalJs(`[...document.querySelectorAll('[role="menu"] button')].find((b) => b.textContent.trim() === "Ajustar stock").click()`);
            await new Promise((resolve) => setTimeout(resolve, 400));
            const prepared = await evalJs(`(() => {
              const selectSetter = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value").set;
              const inputSetter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set;
              const select = [...document.querySelectorAll(".modal-panel select")].find((s) => [...s.options].some((o) => o.text === "Salida"));
              if (!select) return false;
              selectSetter.call(select, "Salida");
              select.dispatchEvent(new Event("change", { bubbles: true }));
              const input = document.querySelector('.modal-panel input[type="number"]');
              if (!input) return false;
              inputSetter.call(input, "8");
              input.dispatchEvent(new Event("input", { bubbles: true }));
              return true;
            })()`);
            if (!prepared) throw new Error("no se pudo preparar el ajuste de stock");
            await new Promise((resolve) => setTimeout(resolve, 200));
            await evalJs(`[...document.querySelectorAll(".modal-panel button")].find((b) => b.textContent.trim() === "Aplicar ajuste").click()`);
            await new Promise((resolve) => setTimeout(resolve, 800));
            const afterRaw = await evalJs(`localStorage.getItem("supply.notifications") || "[]"`);
            const after = JSON.parse(afterRaw);
            const pastilla = after.filter((item) => item.productId === "p2").map((item) => item.kind).sort().join(",");
            const lowEntry = after.find((item) => item.productId === "p2" && item.kind === "low");
            smokeLog(`[smoke] tras agotarse: ${after.length} avisos en total, del repuesto: ${pastilla || "ninguno"}`);
            if (after.length !== 4) throw new Error(`se esperaban 4 notificaciones, hay ${after.length}`);
            if (pastilla !== "low,out") throw new Error(`el repuesto no generó avisos separados (${pastilla || "ninguno"})`);
            if (!lowEntry || lowEntry.stock !== 8) throw new Error("el aviso original de pocas existencias se perdió o cambió");

            // 5. Historial de inventario (página exclusiva del administrador):
            // el ajuste recién hecho debe quedar registrado como evento.
            const adminNav = await evalJs(`[...document.querySelectorAll("aside nav button")].map((b) => b.textContent.trim())`);
            if (!adminNav.some((label) => label.includes("Historial de inventario"))) throw new Error("el administrador no ve la página Historial de inventario");
            await evalJs(`[...document.querySelectorAll("aside nav button")].find((b) => b.textContent.includes("Historial de inventario")).click()`);
            await new Promise((resolve) => setTimeout(resolve, 500));
            const historial = await evalJs(`(() => ({
              filas: document.querySelectorAll("table tbody tr").length,
              ajuste: [...document.querySelectorAll("table tbody tr")].some((row) => row.textContent.includes("Pastilla de freno") && row.textContent.includes("Ajuste de stock")),
              detalle: document.body.textContent.includes("Salida de 8"),
              autor: [...document.querySelectorAll("table tbody tr")].every((row) => row.textContent.includes("Admin")),
            }))()`);
            smokeLog(`[smoke] historial de inventario (admin): ${JSON.stringify(historial)}`);
            if (!historial.filas) throw new Error("el historial de inventario está vacío tras ajustar stock");
            if (!historial.ajuste || !historial.detalle) throw new Error("el ajuste de stock no quedó registrado en el historial");
            if (!historial.autor) throw new Error("el historial no muestra al usuario que hizo la acción");

            // 6. Repuestos: la barra de filtrado rápido reduce los resultados.
            await evalJs(`[...document.querySelectorAll("aside nav button")].find((b) => b.textContent.includes("Repuestos")).click()`);
            await new Promise((resolve) => setTimeout(resolve, 400));
            const input = await evalJs(`(() => {
              const input = document.querySelector('input[placeholder^="Filtrar repuestos"]');
              if (!input) return null;
              const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set;
              setter.call(input, "pastilla");
              input.dispatchEvent(new Event("input", { bubbles: true }));
              return true;
            })()`);
            if (!input) throw new Error("no se encontró la barra de filtrado rápido de Repuestos");
            await new Promise((resolve) => setTimeout(resolve, 300));
            const counter = await evalJs(`[...document.querySelectorAll("span")].map((s) => s.textContent.trim()).find((t) => /^\\d+ repuestos?$/.test(t)) || ""`);
            smokeLog(`[smoke] filtro rápido por texto: contador "${counter}"`);
            if (counter !== "1 repuesto") throw new Error(`el filtro por texto no redujo los resultados (${counter || "sin contador"})`);

            // 7. Chip de stock "Agotado": deja solo el repuesto sin existencias.
            await evalJs(`[...document.querySelectorAll("button")].find((b) => b.textContent.trim() === "Limpiar filtros").click()`);
            await new Promise((resolve) => setTimeout(resolve, 300));
            await evalJs(`[...document.querySelectorAll("button[aria-pressed]")].find((b) => b.textContent.trim() === "Agotado").click()`);
            await new Promise((resolve) => setTimeout(resolve, 300));
            const outCounter = await evalJs(`[...document.querySelectorAll("span")].map((s) => s.textContent.trim()).find((t) => /^\\d+ repuestos?$/.test(t)) || ""`);
            smokeLog(`[smoke] filtro rápido por stock Agotado: contador "${outCounter}"`);
            // Tras el ajuste hay dos repuestos sin existencias (pastilla y bujía).
            if (outCounter !== "2 repuestos") throw new Error(`el filtro Agotado no funcionó (${outCounter || "sin contador"})`);

            // 8. Modal centrado en la ventana (portal a <body>) y no recortado.
            await evalJs(`[...document.querySelectorAll("button")].find((b) => b.textContent.includes("Agregar marca")).click()`);
            await new Promise((resolve) => setTimeout(resolve, 400));
            const modal = await evalJs(`(() => {
              const overlay = document.querySelector(".modal-root");
              if (!overlay) return null;
              const panel = document.querySelector(".modal-panel").getBoundingClientRect();
              const inBody = !document.querySelector("main").contains(overlay);
              const centeredX = Math.abs(panel.left + panel.width / 2 - innerWidth / 2) < 2;
              const centeredY = Math.abs(panel.top + panel.height / 2 - innerHeight / 2) < 2;
              return { inBody, centeredX, centeredY, width: panel.width, height: panel.height };
            })()`);
            smokeLog(`[smoke] modal: ${JSON.stringify(modal)}`);
            if (!modal) throw new Error("no se abrió el modal de Agregar marca");
            if (!modal.inBody) throw new Error("el modal no se renderiza en un portal a <body>");
            if (!modal.centeredX || !modal.centeredY) throw new Error("el modal no quedó centrado en la ventana");

            // 9. Botón "Editar marca": abre el modal en modo edición, también centrado.
            await evalJs(`document.querySelector('.modal-panel [aria-label="Cerrar"]').click()`);
            await new Promise((resolve) => setTimeout(resolve, 300));
            await evalJs(`[...document.querySelectorAll("button")].find((b) => b.textContent.trim() === "Limpiar filtros").click()`);
            await new Promise((resolve) => setTimeout(resolve, 400));
            await evalJs(`[...document.querySelectorAll("button")].find((b) => b.querySelector("span.text-2xl") && b.textContent.includes("modelos registrados")).click()`);
            await new Promise((resolve) => setTimeout(resolve, 500));
            await evalJs(`[...document.querySelectorAll("button")].find((b) => b.textContent.includes("Editar marca")).click()`);
            await new Promise((resolve) => setTimeout(resolve, 400));
            const editModal = await evalJs(`(() => {
              const panel = document.querySelector(".modal-panel");
              if (!panel) return null;
              const rect = panel.getBoundingClientRect();
              return {
                title: panel.querySelector("h2")?.textContent.trim(),
                name: [...panel.querySelectorAll("input")].map((i) => i.value).find(Boolean) || "",
                centeredX: Math.abs(rect.left + rect.width / 2 - innerWidth / 2) < 2,
                centeredY: Math.abs(rect.top + rect.height / 2 - innerHeight / 2) < 2,
              };
            })()`);
            smokeLog(`[smoke] editar marca: ${JSON.stringify(editModal)}`);
            if (!editModal) throw new Error("clic en Editar marca no abrió ningún modal");
            if (editModal.title !== "Editar marca") throw new Error(`el modal abierto no es el de edición (${editModal.title})`);
            if (!editModal.name) throw new Error("el modal de edición no trae el nombre de la marca cargado");
            if (!editModal.centeredX || !editModal.centeredY) throw new Error("el modal de edición no está centrado");

            // 10. Menú de 3 puntos de la última fila: se despliega hacia arriba y no se recorta.
            await evalJs(`document.querySelector('.modal-panel [aria-label="Cerrar"]').click()`);
            await new Promise((resolve) => setTimeout(resolve, 300));
            await evalJs(`[...document.querySelectorAll("aside nav button")].find((b) => b.textContent.includes("Inventario")).click()`);
            await new Promise((resolve) => setTimeout(resolve, 500));
            const flip = await evalJs(`(async () => {
              const buttons = [...document.querySelectorAll('[aria-label^="Opciones de "]')];
              if (!buttons.length) return null;
              const last = buttons[buttons.length - 1];
              last.scrollIntoView({ block: "end" });
              await new Promise((resolve) => setTimeout(resolve, 400));
              last.click();
              await new Promise((resolve) => setTimeout(resolve, 400));
              const menu = document.querySelector('[role="menu"]');
              if (!menu) return null;
              const rect = menu.parentElement.getBoundingClientRect();
              const trigger = last.getBoundingClientRect();
              return {
                menuBottom: Math.round(rect.bottom),
                menuTop: Math.round(rect.top),
                triggerTop: Math.round(trigger.top),
                viewport: innerHeight,
                flipped: rect.bottom <= trigger.top,
                fits: rect.bottom <= innerHeight - 2,
              };
            })()`);
            smokeLog(`[smoke] menu 3 puntos ultima fila: ${JSON.stringify(flip)}`);
            if (!flip) throw new Error("no se abrió el menú de la última fila");
            if (!flip.fits) throw new Error("el menú se sale de la ventana por abajo");
            if (!flip.flipped) throw new Error("el menú no se desplegó hacia arriba al no caber abajo");

            // 11. Límite de venta: no se puede vender más que las existencias.
            await evalJs(`[...document.querySelectorAll("aside nav button")].find((b) => b.textContent.includes("Ventas")).click()`);
            await new Promise((resolve) => setTimeout(resolve, 500));
            for (let click = 0; click < 5; click++) {
              await evalJs(`[...document.querySelectorAll("button")].find((b) => b.textContent.includes("Aceite 5W30") && b.querySelector("small")).click()`);
            }
            await new Promise((resolve) => setTimeout(resolve, 300));
            const limit = await evalJs(`(() => {
              const quantity = document.querySelector("span.min-w-6")?.textContent.trim();
              const plusDisabled = [...document.querySelectorAll('button[aria-label="Agregar una unidad"]')].every((b) => b.disabled);
              const cardDisabled = [...document.querySelectorAll("button")].find((b) => b.textContent.includes("Aceite 5W30") && b.querySelector("small"))?.disabled;
              return { quantity, plusDisabled, cardDisabled };
            })()`);
            smokeLog(`[smoke] limite de venta: ${JSON.stringify(limit)}`);
            if (limit.quantity !== "3") throw new Error(`el carrito admite más que las existencias (${limit.quantity} de 3)`);
            if (!limit.plusDisabled) throw new Error("el botón de agregar unidades no se deshabilita al llegar al límite");
            if (!limit.cardDisabled) throw new Error("la tarjeta del producto no se deshabilita al agotar las existencias");

            // 12. Reporte PDF: ofrece imprimir o descargar, y la descarga genera un PDF real.
            await evalJs(`[...document.querySelectorAll("button")].find((b) => b.textContent.includes("Reporte PDF")).click()`);
            await new Promise((resolve) => setTimeout(resolve, 400));
            const pdfModal = await evalJs(`(() => {
              const panel = document.querySelector(".modal-panel");
              if (!panel) return null;
              return {
                title: panel.querySelector("h2")?.textContent.trim(),
                hasPrint: panel.textContent.includes("Imprimir"),
                hasDownload: panel.textContent.includes("Descargar en este equipo"),
                fileName: [...panel.querySelectorAll("b")].map((b) => b.textContent.trim()).find((t) => t.endsWith(".pdf")) || "",
              };
            })()`);
            smokeLog(`[smoke] modal de PDF: ${JSON.stringify(pdfModal)}`);
            if (!pdfModal) throw new Error("no se abrió el diálogo de exportación de PDF");
            if (pdfModal.title !== "Exportar PDF") throw new Error(`el diálogo no es el de exportación (${pdfModal.title})`);
            if (!pdfModal.hasPrint) throw new Error("falta la opción Imprimir");
            if (!pdfModal.hasDownload) throw new Error("falta la opción Descargar en este equipo");
            if (pdfModal.fileName !== "historial-de-ventas.pdf") throw new Error(`nombre de archivo inesperado (${pdfModal.fileName})`);

            await evalJs(`[...document.querySelectorAll(".modal-panel button")].find((b) => b.textContent.includes("Descargar en este equipo")).click()`);
            const pdfCheck = await evalJs(`(async () => {
              const deadline = Date.now() + 25000;
              while (Date.now() < deadline) {
                try {
                  const response = await fetch("app://supply/_smoke-report.pdf", { cache: "no-store" });
                  if (response.ok) {
                    const buffer = await response.arrayBuffer();
                    const text = new TextDecoder("latin1").decode(buffer);
                    if (text.includes("%%EOF")) {
                      return {
                        bytes: buffer.byteLength,
                        header: text.slice(0, 5),
                        xref: text.includes("xref"),
                        pages: (text.match(/\\/Type \\/Page[^s]/g) || []).length,
                        title: text.includes("Historial de ventas"),
                        summary: text.includes("INGRESOS TOTALES"),
                      };
                    }
                  }
                } catch (error) { /* aún escribiendo el archivo: se reintenta */ }
                await new Promise((resolve) => setTimeout(resolve, 400));
              }
              return null;
            })()`);
            smokeLog(`[smoke] PDF descargado: ${JSON.stringify(pdfCheck)}`);
            if (!pdfCheck) throw new Error("no se generó el archivo PDF al descargar");
            if (pdfCheck.header !== "%PDF-") throw new Error(`el archivo descargado no es un PDF (${pdfCheck.header})`);
            if (!pdfCheck.xref) throw new Error("el PDF no tiene tabla xref (estructura incompleta)");
            if (pdfCheck.bytes < 1500) throw new Error(`el PDF es sospechosamente pequeño (${pdfCheck.bytes} bytes)`);
            if (!pdfCheck.title) throw new Error("el PDF no contiene el título del reporte");
            if (!pdfCheck.summary) throw new Error("el PDF no contiene el resumen del reporte");
            if (!pdfCheck.pages) throw new Error("el PDF no tiene páginas");

            // 13. Roles: cada uno ve y puede hacer solo lo suyo.
            const switchUser = (id) => {
              // El cambio de sesión se hace en localStorage y se recarga; la
              // promesa puede cortarse al destruirse la página, por eso no se espera.
              win.webContents.executeJavaScript(`localStorage.setItem("supply.sessionUser", JSON.stringify("${id}")); location.reload(); true`, true).catch(() => {});
            };

            // Vendedor: consulta inventario y catálogo, pero no puede modificarlos.
            switchUser("u2");
            await new Promise((resolve) => setTimeout(resolve, 3000));
            const vendedorMenu = await evalJs(`(() => {
              const nav = [...document.querySelectorAll("aside nav button")].map((b) => b.textContent.trim());
              return {
                greeting: document.querySelector("main h1")?.textContent.trim() || "",
                navVentas: nav.some((label) => label.includes("Ventas")),
                navGanancias: nav.some((label) => label.includes("Ganancias")),
                navSucursales: nav.some((label) => label.includes("Sucursales")),
                navProveedores: nav.some((label) => label.includes("Proveedores")),
                navInventario: nav.some((label) => label.includes("Inventario")),
                navHistorial: nav.some((label) => label.includes("Historial de inventario")),
                navManual: nav.some((label) => label.includes("Manual de usuario")),
                nuevaVenta: [...document.querySelectorAll("main button")].some((b) => b.textContent.includes("Nueva venta")),
              };
            })()`);
            smokeLog(`[smoke] vendedor - panel y menu: ${JSON.stringify(vendedorMenu)}`);
            if (!vendedorMenu.greeting.includes("Ana")) throw new Error(`la sesión no cambió a la vendedora (${vendedorMenu.greeting})`);
            if (!vendedorMenu.navVentas || !vendedorMenu.nuevaVenta) throw new Error("el vendedor no puede vender");
            if (vendedorMenu.navGanancias || vendedorMenu.navSucursales || vendedorMenu.navProveedores) throw new Error("el vendedor ve páginas administrativas");
            if (vendedorMenu.navHistorial) throw new Error("el vendedor ve el historial de inventario");
            if (vendedorMenu.navManual) throw new Error("el vendedor ve el manual de usuario");

            await evalJs(`[...document.querySelectorAll("aside nav button")].find((b) => b.textContent.includes("Inventario")).click()`);
            await new Promise((resolve) => setTimeout(resolve, 500));
            const vendedorInventario = await evalJs(`(() => ({
              agregar: [...document.querySelectorAll("button")].some((b) => b.textContent.includes("Agregar producto")),
              menus: document.querySelectorAll('[aria-label^="Opciones de "]').length,
              filas: document.querySelectorAll("table tbody tr").length,
            }))()`);
            smokeLog(`[smoke] vendedor - inventario: ${JSON.stringify(vendedorInventario)}`);
            if (vendedorInventario.agregar) throw new Error("el vendedor puede agregar productos al inventario");
            if (vendedorInventario.menus > 0) throw new Error("el vendedor ve menús de edición en el inventario");
            if (vendedorInventario.filas === 0) throw new Error("el vendedor no puede consultar el inventario");

            await evalJs(`[...document.querySelectorAll("aside nav button")].find((b) => b.textContent.includes("Repuestos")).click()`);
            await new Promise((resolve) => setTimeout(resolve, 500));
            const vendedorRepuestos = await evalJs(`(() => ({
              agregarMarca: [...document.querySelectorAll("button")].some((b) => b.textContent.includes("Agregar marca")),
              marcas: document.querySelectorAll("span.text-2xl").length,
            }))()`);
            smokeLog(`[smoke] vendedor - repuestos: ${JSON.stringify(vendedorRepuestos)}`);
            if (vendedorRepuestos.agregarMarca) throw new Error("el vendedor puede agregar marcas");
            if (vendedorRepuestos.marcas === 0) throw new Error("el vendedor no puede consultar el catálogo");

            // El modo explicativo es solo para administradores.
            await evalJs(`[...document.querySelectorAll("aside nav button")].find((b) => b.textContent.includes("Configuración")).click()`);
            await new Promise((resolve) => setTimeout(resolve, 500));
            const vendedorAjustes = await evalJs(`[...document.querySelectorAll("main nav button")].map((b) => b.textContent.trim())`);
            smokeLog(`[smoke] vendedor - secciones de Configuración: ${JSON.stringify(vendedorAjustes)}`);
            if (!vendedorAjustes.includes("Mi perfil")) throw new Error("el vendedor no ve su propio perfil");
            if (vendedorAjustes.includes("Modo explicativo")) throw new Error("el vendedor ve el modo explicativo");
            if (vendedorAjustes.some((label) => label !== "Mi perfil")) throw new Error("el vendedor ve secciones administrativas");

            // Almacenista: gestiona inventario, pero no vende ni administra.
            switchUser("u3");
            await new Promise((resolve) => setTimeout(resolve, 3000));
            const almacenistaMenu = await evalJs(`(() => {
              const nav = [...document.querySelectorAll("aside nav button")].map((b) => b.textContent.trim());
              return {
                greeting: document.querySelector("main h1")?.textContent.trim() || "",
                navVentas: nav.some((label) => label.includes("Ventas")),
                navInventario: nav.some((label) => label.includes("Inventario")),
                navHistorial: nav.some((label) => label.includes("Historial de inventario")),
                navManual: nav.some((label) => label.includes("Manual de usuario")),
                navProveedores: nav.some((label) => label.includes("Proveedores")),
                nuevaVenta: [...document.querySelectorAll("main button")].some((b) => b.textContent.includes("Nueva venta")),
              };
            })()`);
            smokeLog(`[smoke] almacenista - panel y menu: ${JSON.stringify(almacenistaMenu)}`);
            if (!almacenistaMenu.greeting.includes("Beto")) throw new Error(`la sesión no cambió al almacenista (${almacenistaMenu.greeting})`);
            if (almacenistaMenu.navVentas || almacenistaMenu.nuevaVenta) throw new Error("el almacenista puede vender");
            if (!almacenistaMenu.navInventario || !almacenistaMenu.navProveedores) throw new Error("al almacenista le faltan páginas de inventario");
            if (almacenistaMenu.navHistorial) throw new Error("el almacenista ve el historial de inventario");
            if (almacenistaMenu.navManual) throw new Error("el almacenista ve el manual de usuario");

            await evalJs(`[...document.querySelectorAll("aside nav button")].find((b) => b.textContent.includes("Inventario")).click()`);
            await new Promise((resolve) => setTimeout(resolve, 500));
            const almacenistaInventario = await evalJs(`(() => ({
              agregar: [...document.querySelectorAll("button")].some((b) => b.textContent.includes("Agregar producto")),
              menus: document.querySelectorAll('[aria-label^="Opciones de "]').length,
            }))()`);
            smokeLog(`[smoke] almacenista - inventario: ${JSON.stringify(almacenistaInventario)}`);
            if (!almacenistaInventario.agregar) throw new Error("el almacenista no puede agregar productos");
            if (almacenistaInventario.menus === 0) throw new Error("el almacenista no ve menús de edición");

            // 14. Verificación del administrador: el almacenista solo modifica lo ya
            // registrado con la contraseña del administrador; crear y duplicar quedan libres.
            const stockAntes = await evalJs(`JSON.parse(localStorage.getItem("supply.products") || "[]").find((p) => p.id === "p2").stock`);
            await evalJs(`(async () => {
              const menu = [...document.querySelectorAll('[aria-label^="Opciones de "]')].find((b) => b.getAttribute("aria-label").includes("Pastilla de freno"));
              menu.click();
              await new Promise((resolve) => setTimeout(resolve, 400));
              [...document.querySelectorAll('[role="menu"] button')].find((b) => b.textContent.includes("Ajustar stock")).dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, cancelable: true, pointerType: "mouse" }));
              const opcion = [...document.querySelectorAll('[role="menu"] button')].find((b) => b.textContent.includes("Ajustar stock"));
              if (!opcion) throw new Error("el menú se cerró al hacer pointerdown con trackpad");
              opcion.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, cancelable: true }));
              opcion.dispatchEvent(new PointerEvent("pointerup", { bubbles: true, cancelable: true, pointerType: "mouse" }));
              opcion.dispatchEvent(new MouseEvent("mouseup", { bubbles: true, cancelable: true }));
              opcion.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
              await new Promise((resolve) => setTimeout(resolve, 400));
            })()`);
            const ajusteAbierto = await evalJs(`(() => ({
              titulo: document.querySelector(".modal-panel h2")?.textContent.trim() || "",
              verificacion: [...document.querySelectorAll(".modal-panel h2")].some((h) => h.textContent.includes("Autorización")),
            }))()`);
            smokeLog(`[smoke] verificacion - modal de ajuste: ${JSON.stringify(ajusteAbierto)}`);
            if (ajusteAbierto.titulo !== "Ajustar stock") throw new Error(`no se abrió el modal de ajuste (${ajusteAbierto.titulo})`);
            if (ajusteAbierto.verificacion) throw new Error("se pidió verificación antes de intentar aplicar el ajuste");

            // Contraseña incorrecta: el diálogo la rechaza y el stock no cambia.
            await evalJs(`(async () => {
              [...document.querySelectorAll(".modal-panel button")].find((b) => b.textContent.trim() === "Aplicar ajuste").click();
              await new Promise((resolve) => setTimeout(resolve, 400));
              const panel = [...document.querySelectorAll(".modal-panel")].find((p) => p.querySelector("h2")?.textContent.includes("Autorización"));
              const input = panel.querySelector('input[aria-label="Contraseña del administrador"]');
              const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set;
              setter.call(input, "incorrecta");
              input.dispatchEvent(new Event("input", { bubbles: true }));
              await new Promise((resolve) => setTimeout(resolve, 200));
              [...panel.querySelectorAll("button")].find((b) => b.textContent.trim() === "Confirmar").click();
              await new Promise((resolve) => setTimeout(resolve, 400));
            })()`);
            const rechazo = await evalJs(`(() => ({
              error: [...document.querySelectorAll('[role="alert"]')].some((a) => a.textContent.includes("Contraseña incorrecta")),
              abierto: [...document.querySelectorAll(".modal-panel h2")].some((h) => h.textContent.includes("Autorización")),
              stock: JSON.parse(localStorage.getItem("supply.products") || "[]").find((p) => p.id === "p2").stock,
            }))()`);
            smokeLog(`[smoke] verificacion - clave incorrecta: ${JSON.stringify(rechazo)}`);
            if (!rechazo.abierto || !rechazo.error) throw new Error("la contraseña incorrecta no fue rechazada con el diálogo abierto");
            if (rechazo.stock !== stockAntes) throw new Error(`el stock cambió sin autorización (${stockAntes} -> ${rechazo.stock})`);

            // Cancelar: el diálogo se cierra y el ajuste original queda abierto.
            await evalJs(`(async () => {
              const panel = [...document.querySelectorAll(".modal-panel")].find((p) => p.querySelector("h2")?.textContent.includes("Autorización"));
              [...panel.querySelectorAll("button")].find((b) => b.textContent.trim() === "Cancelar").click();
              await new Promise((resolve) => setTimeout(resolve, 400));
            })()`);
            const trasCancelar = await evalJs(`(() => ({
              verificacion: [...document.querySelectorAll(".modal-panel h2")].some((h) => h.textContent.includes("Autorización")),
              ajuste: [...document.querySelectorAll(".modal-panel h2")].some((h) => h.textContent.trim() === "Ajustar stock"),
            }))()`);
            smokeLog(`[smoke] verificacion - cancelar: ${JSON.stringify(trasCancelar)}`);
            if (trasCancelar.verificacion) throw new Error("el diálogo de verificación no se cerró al cancelar");
            if (!trasCancelar.ajuste) throw new Error("al cancelar la verificación se perdió el modal de ajuste abierto");

            // Contraseña correcta: el ajuste se aplica y el historial lo marca verificado.
            await evalJs(`(async () => {
              [...document.querySelectorAll(".modal-panel button")].find((b) => b.textContent.trim() === "Aplicar ajuste").click();
              await new Promise((resolve) => setTimeout(resolve, 400));
              const panel = [...document.querySelectorAll(".modal-panel")].find((p) => p.querySelector("h2")?.textContent.includes("Autorización"));
              const input = panel.querySelector('input[aria-label="Contraseña del administrador"]');
              const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set;
              setter.call(input, "supply2025");
              input.dispatchEvent(new Event("input", { bubbles: true }));
              await new Promise((resolve) => setTimeout(resolve, 200));
              [...panel.querySelectorAll("button")].find((b) => b.textContent.trim() === "Confirmar").click();
              await new Promise((resolve) => setTimeout(resolve, 500));
            })()`);
            const ajusteAplicado = await evalJs(`(() => {
              const evento = JSON.parse(localStorage.getItem("supply.inventoryHistory") || "[]").find((h) => h.action === "ajuste" && h.user.includes("Beto"));
              return {
                stock: JSON.parse(localStorage.getItem("supply.products") || "[]").find((p) => p.id === "p2").stock,
                abiertos: document.querySelectorAll(".modal-panel").length,
                detalle: evento?.detail || "",
                autor: evento?.user || "",
              };
            })()`);
            smokeLog(`[smoke] verificacion - clave correcta: ${JSON.stringify(ajusteAplicado)}`);
            if (ajusteAplicado.stock !== stockAntes + 1) throw new Error(`el ajuste verificado no se aplicó (${stockAntes} -> ${ajusteAplicado.stock})`);
            if (ajusteAplicado.abiertos) throw new Error("quedó algún modal abierto tras verificar");
            if (!ajusteAplicado.detalle.includes("verificado por el administrador")) throw new Error("el historial no marca el ajuste como verificado");
            if (!ajusteAplicado.autor.includes("Beto")) throw new Error(`el historial no conserva al almacenista como autor (${ajusteAplicado.autor})`);

            // Duplicar queda libre: crea la copia sin pedir contraseña.
            const productosAntes = await evalJs(`JSON.parse(localStorage.getItem("supply.products") || "[]").length`);
            await evalJs(`(async () => {
              const menu = [...document.querySelectorAll('[aria-label^="Opciones de "]')].find((b) => b.getAttribute("aria-label").includes("Pastilla de freno"));
              menu.click();
              await new Promise((resolve) => setTimeout(resolve, 400));
              [...document.querySelectorAll('[role="menu"] button')].find((b) => b.textContent.trim() === "Duplicar").click();
              await new Promise((resolve) => setTimeout(resolve, 500));
            })()`);
            const duplicado = await evalJs(`(() => ({
              productos: JSON.parse(localStorage.getItem("supply.products") || "[]").length,
              verificacion: [...document.querySelectorAll(".modal-panel h2")].some((h) => h.textContent.includes("Autorización")),
              copia: JSON.parse(localStorage.getItem("supply.products") || "[]").some((p) => p.name.includes("(copia)")),
            }))()`);
            smokeLog(`[smoke] verificacion - duplicar libre: ${JSON.stringify(duplicado)}`);
            if (duplicado.productos !== productosAntes + 1) throw new Error("duplicar no creó la copia del repuesto");
            if (duplicado.verificacion) throw new Error("duplicar pidió verificación del administrador");
            if (!duplicado.copia) throw new Error("no aparece el repuesto duplicado");

            // Editar una marca existente también pide la contraseña.
            await evalJs(`[...document.querySelectorAll("aside nav button")].find((b) => b.textContent.includes("Repuestos")).click()`);
            await new Promise((resolve) => setTimeout(resolve, 500));
            await evalJs(`(async () => {
              [...document.querySelectorAll("button")].find((b) => b.querySelector("span.text-2xl") && b.textContent.includes("modelos registrados")).click();
              await new Promise((resolve) => setTimeout(resolve, 500));
              [...document.querySelectorAll("button")].find((b) => b.textContent.includes("Editar marca")).click();
              await new Promise((resolve) => setTimeout(resolve, 400));
            })()`);
            const marcaEditar = await evalJs(`(() => ({
              titulo: document.querySelector(".modal-panel h2")?.textContent.trim() || "",
              verificacion: [...document.querySelectorAll(".modal-panel h2")].some((h) => h.textContent.includes("Autorización")),
            }))()`);
            smokeLog(`[smoke] verificacion - modal de marca: ${JSON.stringify(marcaEditar)}`);
            if (marcaEditar.titulo !== "Editar marca") throw new Error(`no se abrió el modal de edición de marca (${marcaEditar.titulo})`);
            if (marcaEditar.verificacion) throw new Error("se pidió verificación antes de intentar guardar la marca");
            await evalJs(`(async () => {
              [...document.querySelectorAll(".modal-panel button")].find((b) => b.textContent.trim() === "Guardar cambios").click();
              await new Promise((resolve) => setTimeout(resolve, 400));
            })()`);
            const marcaVerificada = await evalJs(`(() => ({
              verificacion: [...document.querySelectorAll(".modal-panel h2")].some((h) => h.textContent.includes("Autorización")),
              marca: [...document.querySelectorAll(".modal-panel h2")].some((h) => h.textContent.trim() === "Editar marca"),
            }))()`);
            smokeLog(`[smoke] verificacion - editar marca: ${JSON.stringify(marcaVerificada)}`);
            if (!marcaVerificada.verificacion) throw new Error("editar una marca no pidió la contraseña del administrador");
            if (!marcaVerificada.marca) throw new Error("al pedir verificación se cerró el modal de la marca");
            // Se cancela y se cierra: la marca queda intacta para los pasos siguientes.
            await evalJs(`(async () => {
              const panel = [...document.querySelectorAll(".modal-panel")].find((p) => p.querySelector("h2")?.textContent.includes("Autorización"));
              [...panel.querySelectorAll("button")].find((b) => b.textContent.trim() === "Cancelar").click();
              await new Promise((resolve) => setTimeout(resolve, 400));
              document.querySelector('.modal-panel [aria-label="Cerrar"]').click();
              await new Promise((resolve) => setTimeout(resolve, 400));
            })()`);

            // 15. Manual de usuario (solo administrador): el botón aparece, el PDF
            // se sirve desde la propia app y se abre con el visor del sistema.
            switchUser("u1");
            await new Promise((resolve) => setTimeout(resolve, 3000));
            const manualNav = await evalJs(`(() => ({
              boton: [...document.querySelectorAll("aside nav button")].some((b) => b.textContent.includes("Manual de usuario")),
              insignia: [...document.querySelectorAll("aside nav button")].some((b) => b.textContent.includes("Manual de usuario") && b.textContent.includes("PDF")),
            }))()`);
            smokeLog(`[smoke] manual - botón del administrador: ${JSON.stringify(manualNav)}`);
            if (!manualNav.boton) throw new Error("el administrador no ve el botón del manual de usuario");
            if (!manualNav.insignia) throw new Error("el botón del manual no indica que es un PDF");

            const manualPdf = await evalJs(`fetch("/Manual-Supply.pdf").then(async (response) => ({
              status: response.status,
              tipo: response.headers.get("content-type") || "",
              cabecera: (await response.text()).slice(0, 5),
            }))`);
            smokeLog(`[smoke] manual - PDF servido: ${JSON.stringify(manualPdf)}`);
            if (manualPdf.status !== 200) throw new Error(`el manual no se sirve desde la app (estado ${manualPdf.status})`);
            if (!manualPdf.tipo.includes("application/pdf")) throw new Error(`el manual no se sirve como PDF (${manualPdf.tipo})`);
            if (manualPdf.cabecera !== "%PDF-") throw new Error("el archivo del manual no es un PDF válido");

            const manualOpened = new Promise((resolve) => { openManualRequested = resolve; });
            await evalJs(`[...document.querySelectorAll("aside nav button")].find((b) => b.textContent.includes("Manual de usuario")).click()`);
            const manualPath = await Promise.race([
              manualOpened,
              new Promise((_, reject) => setTimeout(() => reject(new Error("el botón del manual no llegó al proceso principal")), 8000)),
            ]);
            openManualRequested = null;
            const manualFile = await fs.promises.readFile(manualPath);
            const manualCheck = { bytes: manualFile.length, header: manualFile.subarray(0, 5).toString(), ruta: manualPath };
            smokeLog(`[smoke] manual - apertura: ${JSON.stringify(manualCheck)}`);
            if (manualCheck.header !== "%PDF-") throw new Error(`el manual extraído no es un PDF válido (${manualCheck.header})`);
            if (manualCheck.bytes < 100000) throw new Error(`el manual extraído es sospechosamente pequeño (${manualCheck.bytes} bytes)`);
            await fs.promises.rm(manualPath, { force: true });

            // 16. Modo explicativo (solo administrador): activar, demostrar y restaurar.
            await evalJs(`[...document.querySelectorAll("aside nav button")].find((b) => b.textContent.includes("Configuración")).click()`);
            await new Promise((resolve) => setTimeout(resolve, 500));
            await evalJs(`[...document.querySelectorAll("button")].find((b) => b.textContent.trim() === "Modo explicativo").click()`);
            await new Promise((resolve) => setTimeout(resolve, 500));
            const demoSeccion = await evalJs(`(() => ({
              titulo: document.querySelector(".enter-up h2")?.textContent.trim() || "",
              guia: [...document.querySelectorAll("h3")].some((h) => h.textContent.includes("Asesoría por producto")),
              activado: document.querySelector('button[aria-label="Activar o desactivar el modo explicativo"]')?.getAttribute("aria-checked") === "true",
            }))()`);
            smokeLog(`[smoke] modo explicativo - sección: ${JSON.stringify(demoSeccion)}`);
            if (demoSeccion.titulo !== "Modo explicativo") throw new Error(`no se abrió la sección del modo explicativo (${demoSeccion.titulo})`);
            if (!demoSeccion.guia) throw new Error("falta la guía de asesoría por producto");

            // Activar y comprobar que los datos reales quedan respaldados.
            await evalJs(`document.querySelector('button[aria-label="Activar o desactivar el modo explicativo"]').click()`);
            await new Promise((resolve) => setTimeout(resolve, 800));
            const demoActivo = await evalJs(`(() => ({
              activado: localStorage.getItem("supply.demoMode") === "true",
              respaldo: Boolean(localStorage.getItem("supply.demoBackup")),
              interruptor: document.querySelector('button[aria-label="Activar o desactivar el modo explicativo"]')?.getAttribute("aria-checked") === "true",
              indicador: [...document.querySelectorAll("header span")].some((s) => s.textContent.trim() === "Modo explicativo"),
            }))()`);
            smokeLog(`[smoke] modo explicativo - activación: ${JSON.stringify(demoActivo)}`);
            if (!demoActivo.activado || !demoActivo.interruptor) throw new Error("el modo explicativo no quedó activado");
            if (!demoActivo.respaldo) throw new Error("no se respaldó la información real antes de activar");
            if (!demoActivo.indicador) throw new Error("no aparece el indicador de modo explicativo en la barra");

            // Con el modo activo, la app muestra los datos de Cabimas.
            await evalJs(`[...document.querySelectorAll("aside nav button")].find((b) => b.textContent.includes("Inventario")).click()`);
            await new Promise((resolve) => setTimeout(resolve, 500));
            const demoInventario = await evalJs(`(() => ({
              productos: document.querySelectorAll("table tbody tr").length,
              pastillas: [...document.querySelectorAll("b")].some((b) => b.textContent.includes("Pastillas de freno cerámicas")),
              asesoria: document.body.textContent.includes("taxistas"),
              codigos: document.body.textContent.includes("CAB-"),
            }))()`);
            smokeLog(`[smoke] modo explicativo - inventario: ${JSON.stringify(demoInventario)}`);
            if (!demoInventario.pastillas) throw new Error("el inventario no muestra los productos de demostración");
            if (!demoInventario.asesoria) throw new Error("no se ve la asesoría de los productos en el inventario");

            await evalJs(`[...document.querySelectorAll("aside nav button")].find((b) => b.textContent.includes("Ventas")).click()`);
            await new Promise((resolve) => setTimeout(resolve, 500));
            await evalJs(`[...document.querySelectorAll("button")].find((b) => b.textContent.trim() === "Historial").click()`);
            await new Promise((resolve) => setTimeout(resolve, 500));
            const demoVentas = await evalJs(`(() => ({
              ventas: document.querySelectorAll("table tbody tr").length,
              cliente: document.body.textContent.includes("Villalobos"),
              cabimas: document.body.textContent.includes("Cabimas"),
            }))()`);
            smokeLog(`[smoke] modo explicativo - historial de ventas: ${JSON.stringify(demoVentas)}`);
            if (demoVentas.ventas === 0) throw new Error("el modo explicativo no cargó ventas");
            if (!demoVentas.cliente) throw new Error("no aparecen los clientes de la demostración");

            await evalJs(`[...document.querySelectorAll("aside nav button")].find((b) => b.textContent.includes("Sucursales")).click()`);
            await new Promise((resolve) => setTimeout(resolve, 500));
            const demoSucursales = await evalJs(`document.body.textContent.includes("Cabimas Centro")`);
            smokeLog(`[smoke] modo explicativo - sucursales de Cabimas: ${demoSucursales}`);
            if (!demoSucursales) throw new Error("no aparecen las sucursales de Cabimas");

            // Con ventas cargadas, los gráficos de finanzas deben pintar barras reales.
            // Las barras de recharts se animan con requestAnimationFrame, así que se
            // sondea hasta un tope en lugar de medir una sola vez.
            // Además, la ventana se reafirma visible: si quedó minimizada o tapada,
            // la animación no avanza y la medición daría cero barras.
            win.restore();
            win.show();
            win.focus();
            const contarBarras = `
              (async () => {
                const sample = () => {
                  const rects = [...document.querySelectorAll(".recharts-rectangle")];
                  let visibles = 0, errores = 0;
                  for (const r of rects) {
                    try { if (r.getBBox().height > 1) visibles += 1; } catch { errores += 1; }
                  }
                  return { total: rects.length, visibles, errores };
                };
                let last = sample();
                const deadline = Date.now() + 6000;
                while (last.visibles === 0 && Date.now() < deadline) {
                  await new Promise((resolve) => setTimeout(resolve, 300));
                  last = sample();
                }
                return { ...last, oculta: document.hidden, raf: typeof requestAnimationFrame === "function" };
              })()`;
            await evalJs(`[...document.querySelectorAll("aside nav button")].find((b) => b.textContent.includes("Ganancias")).click()`);
            await new Promise((resolve) => setTimeout(resolve, 800));
            const gananciasChart = await evalJs(`(async () => {
              const conteo = await ${contarBarras};
              return { ...conteo, etiquetas: document.body.textContent.includes("Esta semana") };
            })()`);
            smokeLog(`[smoke] ganancias - gráfico de ingresos: ${JSON.stringify(gananciasChart)}`);
            if (gananciasChart.visibles === 0) throw new Error(`el gráfico de Ganancias no muestra barras pese a haber ventas (${gananciasChart.total} barras, ${gananciasChart.errores} errores de medida, página oculta: ${gananciasChart.oculta})`);
            if (!gananciasChart.etiquetas) throw new Error("falta la leyenda del gráfico de Ganancias");

            await evalJs(`[...document.querySelectorAll("aside nav button")].find((b) => b.textContent.includes("Análisis")).click()`);
            await new Promise((resolve) => setTimeout(resolve, 800));
            const analisisChart = await evalJs(`(async () => {
              const conteo = await ${contarBarras};
              const select = [...document.querySelectorAll("select")].find((s) => [...s.options].some((o) => o.value === "mes" || o.text === "Este mes"));
              return { ...conteo, haySelector: Boolean(select) };
            })()`);
            smokeLog(`[smoke] análisis - gráfico comparativo: ${JSON.stringify(analisisChart)}`);
            if (analisisChart.visibles === 0) throw new Error(`el gráfico de Análisis de ventas no muestra barras pese a haber ventas (${analisisChart.total} barras)`);
            if (!analisisChart.haySelector) throw new Error("falta el selector de periodo en Análisis de ventas");

            const analisisMes = await evalJs(`(() => {
              const select = [...document.querySelectorAll("select")].find((s) => [...s.options].some((o) => o.value === "mes" || o.text === "Este mes"));
              const setter = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value").set;
              setter.call(select, "mes");
              select.dispatchEvent(new Event("change", { bubbles: true }));
              return true;
            })()`);
            if (!analisisMes) throw new Error("no se pudo cambiar el periodo del análisis");
            await new Promise((resolve) => setTimeout(resolve, 600));
            const analisisBarrasMes = await evalJs(`(async () => (await ${contarBarras}).visibles)()`);
            smokeLog(`[smoke] análisis - barras con periodo 'Este mes': ${JSON.stringify(analisisBarrasMes)}`);
            if (analisisBarrasMes === 0) throw new Error("el selector de periodo no actualiza el gráfico");

            // Al desactivar se recupera la información real.
            await evalJs(`[...document.querySelectorAll("aside nav button")].find((b) => b.textContent.includes("Configuración")).click()`);
            await new Promise((resolve) => setTimeout(resolve, 500));
            await evalJs(`[...document.querySelectorAll("button")].find((b) => b.textContent.trim() === "Modo explicativo").click()`);
            await new Promise((resolve) => setTimeout(resolve, 500));
            await evalJs(`document.querySelector('button[aria-label="Activar o desactivar el modo explicativo"]').click()`);
            await new Promise((resolve) => setTimeout(resolve, 800));
            const demoApagado = await evalJs(`(() => ({
              activado: localStorage.getItem("supply.demoMode") === "false",
              respaldo: ["null", null].includes(localStorage.getItem("supply.demoBackup")),
              indicador: ![...document.querySelectorAll("header span")].some((s) => s.textContent.trim() === "Modo explicativo"),
            }))()`);
            smokeLog(`[smoke] modo explicativo - desactivación: ${JSON.stringify(demoApagado)}`);
            if (demoApagado.activado !== true || !demoApagado.indicador) throw new Error("el modo explicativo no quedó desactivado");
            if (demoApagado.respaldo !== true) throw new Error("el respaldo no se liberó al desactivar");

            await evalJs(`[...document.querySelectorAll("aside nav button")].find((b) => b.textContent.includes("Inventario")).click()`);
            await new Promise((resolve) => setTimeout(resolve, 500));
            const inventarioRestaurado = await evalJs(`(() => ({
              aceite: [...document.querySelectorAll("b")].some((b) => b.textContent.includes("Aceite 5W30")),
              demo: [...document.querySelectorAll("b")].some((b) => b.textContent.includes("Pastillas de freno cerámicas")),
              filas: document.querySelectorAll("table tbody tr").length,
            }))()`);
            smokeLog(`[smoke] modo explicativo - inventario restaurado: ${JSON.stringify(inventarioRestaurado)}`);
            if (!inventarioRestaurado.aceite || inventarioRestaurado.demo) throw new Error("la información real no se restauró al desactivar");

            // Regresión del clic con trackpad: borrar un repuesto desde el menú
            // de 3 puntos debe funcionar aunque el panel flotante esté en un portal.
            await evalJs(`(async () => {
              const menu = [...document.querySelectorAll('[aria-label^="Opciones de "]')].find((b) => b.getAttribute("aria-label").includes("Pastilla de freno (copia)"));
              if (!menu) throw new Error("no se encontró el menú del repuesto duplicado");
              menu.click();
              await new Promise((resolve) => setTimeout(resolve, 400));
              const opcion = [...document.querySelectorAll('[role="menu"] button')].find((b) => b.textContent.includes("Eliminar"));
              if (!opcion) throw new Error("no se encontró la opción Eliminar en el menú");
              opcion.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, cancelable: true, pointerType: "mouse" }));
              if (!opcion.isConnected) throw new Error("el menú se cerró con el pointerdown del trackpad antes de eliminar");
              opcion.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, cancelable: true }));
              opcion.dispatchEvent(new PointerEvent("pointerup", { bubbles: true, cancelable: true, pointerType: "mouse" }));
              opcion.dispatchEvent(new MouseEvent("mouseup", { bubbles: true, cancelable: true }));
              opcion.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
              await new Promise((resolve) => setTimeout(resolve, 400));
            })()`);
            const confirmarEliminacion = await evalJs(`(() => ({
              modal: [...document.querySelectorAll(".modal-panel h2")].some((h) => h.textContent.trim() === "Eliminar producto"),
              nombre: document.querySelector(".modal-panel p b")?.textContent || "",
            }))()`);
            smokeLog(`[smoke] eliminar con trackpad - confirmación: ${JSON.stringify(confirmarEliminacion)}`);
            if (!confirmarEliminacion.modal || !confirmarEliminacion.nombre.includes("(copia)")) throw new Error("el clic con trackpad no abrió la confirmación de eliminación");
            await evalJs(trackpadClick(`[...document.querySelectorAll(".modal-panel button")].find((b) => b.textContent.trim() === "Eliminar")`));
            await new Promise((resolve) => setTimeout(resolve, 500));
            const eliminado = await evalJs(`(() => ({
              copia: [...document.querySelectorAll("table tbody tr b")].some((b) => b.textContent.includes("Pastilla de freno (copia)")),
              filas: document.querySelectorAll("table tbody tr").length,
            }))()`);
            smokeLog(`[smoke] eliminar con trackpad - resultado: ${JSON.stringify(eliminado)}`);
            if (eliminado.copia) throw new Error("no se eliminó el repuesto al hacer clic con trackpad");
            if (eliminado.filas !== 12) throw new Error(`después de eliminar hay ${eliminado.filas} filas, se esperaban 12`);

            await evalJs(`[...document.querySelectorAll("aside nav button")].find((b) => b.textContent.includes("Configuración")).click()`);
            await new Promise((resolve) => setTimeout(resolve, 500));
            await evalJs(`[...document.querySelectorAll("button")].find((b) => b.textContent.trim() === "General").click()`);
            await new Promise((resolve) => setTimeout(resolve, 400));
            const idiomas = await evalJs(`(() => {
              const select = [...document.querySelectorAll("select")].find((s) => [...s.options].some((o) => o.text === "Español"));
              if (!select) return null;
              return {
                activos: [...select.options].filter((o) => !o.disabled).map((o) => o.text),
                bloqueados: [...select.options].filter((o) => o.disabled).map((o) => o.text),
                valor: select.value,
              };
            })()`);
            smokeLog(`[smoke] idioma en Configuración: ${JSON.stringify(idiomas)}`);
            if (!idiomas) throw new Error("no se encuentra el selector de idioma en Configuración");
            if (idiomas.valor !== "Español") throw new Error("el idioma activo no es Español");
            if (idiomas.activos.length !== 1 || idiomas.activos[0] !== "Español") throw new Error("hay más de un idioma habilitado");
            if (idiomas.bloqueados.length !== 2 || !idiomas.bloqueados.every((t) => t.includes("próximamente"))) throw new Error("los idiomas pendientes no están deshabilitados o no dicen «próximamente»");

            // Tasa BCV del día y calculadora de USD a bolívares.
            await evalJs(`[...document.querySelectorAll("aside nav button")].find((b) => b.textContent.includes("Métodos de pago")).click()`);
            await new Promise((resolve) => setTimeout(resolve, 500));
            const tasaBcv = await evalJs(`(() => {
              const titulo = [...document.querySelectorAll("h2")].find((h) => h.textContent.includes("Tasa de cambio BCV"));
              const seccion = titulo?.closest("section");
              return {
                mensaje: [...document.querySelectorAll("p[aria-live='polite']")].find((p) => p.textContent.includes("BCV"))?.textContent.trim() || "",
                valor: seccion?.querySelector("b")?.textContent.trim() || "",
                guardada: JSON.parse(localStorage.getItem("supply.exchangeRate") || "null"),
              };
            })()`);
            smokeLog(`[smoke] tasa BCV: ${JSON.stringify(tasaBcv)}`);
            if (!tasaBcv.mensaje.includes("Tasa de hoy") || !tasaBcv.mensaje.includes("actualizada hoy")) throw new Error(`el mensaje no indica que es la tasa de hoy actualizada hoy (${tasaBcv.mensaje})`);
            if (tasaBcv.valor !== "Bs. 919,82") throw new Error(`la tasa mostrada no es la del BCV (${tasaBcv.valor})`);
            if (tasaBcv.guardada !== 919.8227) throw new Error(`la tasa persistida no es la del BCV (${tasaBcv.guardada})`);
            await evalJs(`(async () => {
              const titulo = [...document.querySelectorAll("h2")].find((h) => h.textContent.includes("Calculadora USD"));
              const input = titulo?.closest("section")?.querySelector('input[type="number"]');
              if (!input) throw new Error("no se encontró la calculadora de USD a bolívares");
              const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set;
              setter.call(input, "10");
              input.dispatchEvent(new Event("input", { bubbles: true }));
              await new Promise((resolve) => setTimeout(resolve, 250));
            })()`);
            const calculo = await evalJs(`(() => {
              const titulo = [...document.querySelectorAll("h2")].find((h) => h.textContent.includes("Calculadora USD"));
              const seccion = titulo?.closest("section");
              return seccion?.querySelector('[aria-live="polite"]')?.textContent.trim() || "";
            })()`);
            smokeLog(`[smoke] calculadora USD a bolívares: ${JSON.stringify(calculo)}`);
            if (calculo !== "Bs. 9.198,23") throw new Error(`la calculadora no convirtió 10 USD con la tasa BCV (${calculo})`);

            // 17. Cerrar sesión desde un perfil vuelve al inicio de sesión y el
            // video de fondo sigue ahí, en bucle y sin sonido: no desaparece.
            await evalJs(`[...document.querySelectorAll("header button")].at(-1).click()`);
            await new Promise((resolve) => setTimeout(resolve, 400));
            const menuPerfilSigueAbierto = await evalJs(`(() => {
              const salir = [...document.querySelectorAll("button")].find((b) => b.textContent.includes("Cerrar sesión"));
              if (!salir) return false;
              salir.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, cancelable: true, pointerType: "mouse" }));
              return [...document.querySelectorAll("button")].some((b) => b.textContent.includes("Cerrar sesión"));
            })()`);
            if (!menuPerfilSigueAbierto) throw new Error("el menú de perfil se cerró con el pointerdown del trackpad antes de poder cerrar sesión");
            await evalJs(trackpadClick(`[...document.querySelectorAll("button")].find((b) => b.textContent.includes("Cerrar sesión"))`));
            await new Promise((resolve) => setTimeout(resolve, 1200));
            const trasSalir = await evalJs(`(async () => {
              const video = document.querySelector("video");
              if (video) {
                const deadline = Date.now() + 5000;
                while (Date.now() < deadline && (video.readyState < 2 || video.paused) && !video.error) {
                  await new Promise((resolve) => setTimeout(resolve, 200));
                }
              }
              return {
                login: [...document.querySelectorAll("input")].some((i) => i.type === "email"),
                video: Boolean(video),
                silencioso: video ? video.muted : false,
                enBucle: video ? video.loop : false,
                error: video && video.error ? video.error.code : null,
                reproduciendo: video ? (!video.paused && !video.ended && video.readyState >= 2) : false,
              };
            })()`);
            smokeLog(`[smoke] cerrar sesión - video del login: ${JSON.stringify(trasSalir)}`);
            if (!trasSalir.login) throw new Error("cerrar sesión no volvió a la pantalla de inicio de sesión");
            if (!trasSalir.video) throw new Error("el video de fondo desapareció al cerrar sesión");
            if (!trasSalir.silencioso) throw new Error("el video del login dejó de estar silenciado tras cerrar sesión");
            if (!trasSalir.enBucle) throw new Error("el video del login dejó de estar en bucle tras cerrar sesión");
            if (trasSalir.error) throw new Error(`el video del login falló tras cerrar sesión (código ${trasSalir.error})`);
            if (!trasSalir.reproduciendo) throw new Error("el video del login no se reproduce tras cerrar sesión");

            // Se vuelve a entrar como administrador para la comprobación siguiente.
            await evalJs(`[...document.querySelectorAll("button")].find((b) => b.textContent.includes("Iniciar sesión")).click()`);
            await new Promise((resolve) => setTimeout(resolve, 2500));
            const reingreso = await evalJs(`[...document.querySelectorAll("button")].some((b) => b.textContent.includes("Dashboard global"))`);
            smokeLog(`[smoke] reingreso tras cerrar sesión: ${JSON.stringify(reingreso)}`);
            if (!reingreso) throw new Error("no se pudo volver a iniciar sesión después de la prueba");

            // 18. Cerrar el programa termina la sesión: al reabrir pide login.
            const closed = new Promise((resolve) => win.on("closed", resolve));
            win.close();
            await closed;
            await new Promise((resolve) => setTimeout(resolve, 600));
            const second = createWindow();
            await new Promise((resolve) => second.webContents.once("did-finish-load", resolve));
            await new Promise((resolve) => setTimeout(resolve, 600));
            const reopened = await second.webContents.executeJavaScript(`(() => ({
              sesion: localStorage.getItem("supply_session"),
              usuario: localStorage.getItem("supply.sessionUser"),
              login: [...document.querySelectorAll("input")].some((i) => i.type === "email"),
              panel: [...document.querySelectorAll("button")].some((b) => b.textContent.includes("Dashboard global")),
              olvido: document.body.textContent.includes("Olvidaste tu contrase"),
            }))()`, true);
            smokeLog(`[smoke] tras cerrar y reabrir el programa: ${JSON.stringify(reopened)}`);
            if (reopened.sesion !== null) throw new Error("cerrar el programa no cerró la sesión");
            if (reopened.panel) throw new Error("el programa reabrió dentro del panel en vez del login");
            if (!reopened.login) throw new Error("no aparece la pantalla de inicio de sesión al reabrir");
            if (reopened.olvido) throw new Error("sigue visible la opción de olvido de contraseña");

            // 19. Video del login: corre en bucle, SIN sonido, sin error de códec,
            // y el logo de la empresa carga bien.
            const loginMedia = await second.webContents.executeJavaScript(`(async () => {
              const video = document.querySelector("video");
              const logo = [...document.images].every((img) => img.complete && img.naturalWidth > 0);
              if (!video) return { logo, video: false };
              const deadline = Date.now() + 5000;
              while (Date.now() < deadline && (video.readyState < 2 || video.paused) && !video.error) {
                await new Promise((resolve) => setTimeout(resolve, 200));
              }
              return {
                logo,
                video: true,
                silencioso: video.muted,
                enBucle: video.loop,
                error: video.error ? video.error.code : null,
                reproduciendo: !video.paused && !video.ended && video.readyState >= 2,
                duracion: Number.isFinite(video.duration) ? Math.round(video.duration) : null,
                reduceMotion: matchMedia("(prefers-reduced-motion: reduce)").matches,
              };
            })()`, true);
            smokeLog(`[smoke] video y logo del login: ${JSON.stringify(loginMedia)}`);
            if (!loginMedia.video) throw new Error("no hay video de fondo en la pantalla de inicio de sesión");
            if (loginMedia.error) throw new Error(`el video del login falló en Electron (código de error ${loginMedia.error}): conviértelo a WebM`);
            if (!loginMedia.silencioso) throw new Error("el video del login no está silenciado");
            if (!loginMedia.enBucle) throw new Error("el video del login no está en bucle");
            if (!loginMedia.logo) throw new Error("el logo de la empresa no carga en el login");
            if (!loginMedia.reproduciendo) throw new Error("el video del login no se reproduce en Electron");
            if (loginMedia.reduceMotion) smokeLog("[smoke] aviso: movimiento reducido activo; aun así el video se reproduce (siempre en bucle)");

            smokeLog(errors === 0 ? "[smoke] OK: todo verificado sin errores de consola" : `[smoke] verificado con ${errors} error(es) de consola`);
            clearTimeout(watchdog);
            try { await second.webContents.executeJavaScript(`localStorage.clear()`, true); } catch { /* el perfil de la prueba es desechable */ }
            forceExit(errors === 0 ? 0 : 1);
          } catch (error) {
            smokeLog(`[smoke] FALLO: ${error.message}`);
            clearTimeout(watchdog);
            for (const page of [win, typeof second !== "undefined" ? second : null]) {
              try { if (page && !page.isDestroyed()) await page.webContents.executeJavaScript(`localStorage.clear()`, true); } catch { /* mejor esfuerzo */ }
            }
            forceExit(1);
          }
        }, 1200);
      });
    }

    app.on("activate", () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow();
    });
  });

  app.on("window-all-closed", () => {
    // En la app real cerrar la ventana termina el programa. En la prueba no:
    // el paso final cierra la ventana a propósito y abre otra para comprobar
    // que la sesión quedó cerrada.
    if (process.platform !== "darwin" && !SMOKE) app.quit();
  });
}
