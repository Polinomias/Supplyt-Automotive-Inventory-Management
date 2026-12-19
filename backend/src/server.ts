import { buildApp } from "./app";
import { env } from "./config/env";
import { prisma } from "./db/prisma";

async function main(): Promise<void> {
  const app = await buildApp();

  try {
    await prisma.$connect();
    await app.listen({ port: env.PORT, host: env.HOST });
    app.log.info(
      `Supply API lista en http://localhost:${env.PORT}/api/v1  ·  Docs: http://localhost:${env.PORT}/docs`
    );
  } catch (error) {
    app.log.error(error);
    process.exit(1);
  }

  const shutdown = async (signal: string): Promise<void> => {
    app.log.info(`Recibida señal ${signal}, cerrando el servidor...`);
    await app.close();
    await prisma.$disconnect();
    process.exit(0);
  };

  process.on("SIGINT", () => void shutdown("SIGINT"));
  process.on("SIGTERM", () => void shutdown("SIGTERM"));
}

void main();
