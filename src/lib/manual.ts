// El manual viaja con la aplicación: el PDF se genera con `npm run manual` y se
// copia a public/. En el navegador se abre en una pestaña; en Electron,
// main.cjs lo detecta y lo muestra en una ventana propia con el visor de PDF.
export const MANUAL_FILE = "Manual-Supply.pdf";

export function openManual() {
  window.open(`/${MANUAL_FILE}`, "_blank");
}
