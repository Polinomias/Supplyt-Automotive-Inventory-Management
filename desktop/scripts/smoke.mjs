// Arranca la app de escritorio sin mostrar ventana y verifica que el renderer
// cargue sin errores de consola. Útil para comprobar el empaquetado.
import { spawn } from "node:child_process";
import electronPath from "electron";

const child = spawn(electronPath, ["."], {
  stdio: "inherit",
  env: { ...process.env, SMOKE_TEST: "1" },
});

child.on("exit", (code) => process.exit(code ?? 1));
