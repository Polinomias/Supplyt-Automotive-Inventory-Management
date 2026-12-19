/**
 * Exporta la especificación OpenAPI sin levantar el servidor ni conectar a la
 * base de datos (útil para documentación y para el cliente del frontend).
 *
 *   pnpm tsx scripts/dump-openapi.ts            → imprime el resumen
 *   pnpm tsx scripts/dump-openapi.ts --json      → imprime el JSON completo
 */
import { buildApp } from "../src/app";

interface OpenApiOperation {
  summary?: string;
  tags?: string[];
}

interface OpenApiSpec {
  paths: Record<string, Record<string, OpenApiOperation>>;
}

async function main(): Promise<void> {
  const app = await buildApp();
  await app.ready();
  const spec = (app as unknown as { swagger: () => OpenApiSpec }).swagger();
  const methods = ["get", "post", "put", "patch", "delete"];

  if (process.argv.includes("--json")) {
    process.stdout.write(JSON.stringify(spec, null, 2));
    await app.close();
    return;
  }

  const lines: string[] = [];
  for (const path of Object.keys(spec.paths).sort()) {
    const operations = spec.paths[path] ?? {};
    for (const method of methods) {
      const op = operations[method];
      if (!op) continue;
      const tag = op.tags?.[0] ?? "";
      lines.push(
        `${method.toUpperCase().padEnd(6)} ${path.padEnd(46)} ${tag.padEnd(12)} ${op.summary ?? ""}`
      );
    }
  }
  console.log(`Total: ${lines.length} endpoints\n`);
  console.log(lines.join("\n"));

  await app.close();
}

void main();
