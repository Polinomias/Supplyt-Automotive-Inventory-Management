import Fastify, { type FastifyInstance } from "fastify";
import cors from "@fastify/cors";
import helmet from "@fastify/helmet";
import rateLimit from "@fastify/rate-limit";
import { corsOrigins, env, isProd } from "./config/env";
import { registerSwagger } from "./plugins/swagger";
import { registerRoutes } from "./routes";
import { errorHandler } from "./shared/errors";

/** Construye la aplicación Fastify (sin escuchar), reutilizable en tests. */
export async function buildApp(): Promise<FastifyInstance> {
  const app = Fastify({
    logger: isProd
      ? { level: env.LOG_LEVEL }
      : {
          level: env.LOG_LEVEL,
          transport: {
            target: "pino-pretty",
            options: { translateTime: "SYS:HH:MM:ss", ignore: "pid,hostname" },
          },
        },
    trustProxy: true,
    bodyLimit: 5 * 1024 * 1024,
  });

  // La validación de entrada se hace con Zod (en cada controlador).
  // Los `schema` de las rutas se usan únicamente para documentar OpenAPI,
  // por lo que desactivamos el validador JSON Schema de Fastify.
  app.setValidatorCompiler(() => (data: unknown) => ({ value: data }));

  app.setErrorHandler(errorHandler);

  app.setNotFoundHandler((request, reply) => {
    reply.status(404).send({
      error: {
        code: "NOT_FOUND",
        message: `Ruta ${request.method} ${request.url} no encontrada`,
      },
    });
  });

  await app.register(helmet, {
    contentSecurityPolicy: false,
    crossOriginEmbedderPolicy: false,
  });
  await app.register(cors, {
    origin: corsOrigins.length > 0 ? corsOrigins : true,
    credentials: true,
  });
  await app.register(rateLimit, {
    max: env.RATE_LIMIT_MAX,
    timeWindow: env.RATE_LIMIT_WINDOW,
  });

  await registerSwagger(app);
  await app.register(registerRoutes, { prefix: "/api/v1" });

  app.get(
    "/health",
    { schema: { tags: ["Sistema"], summary: "Estado del servicio" } },
    async () => ({
      status: "ok",
      service: "supply-api",
      version: "1.0.0",
      time: new Date().toISOString(),
    })
  );

  app.get("/", { schema: { hide: true } }, async () => ({
    name: "Supply API",
    version: "1.0.0",
    docs: "/docs",
    api: "/api/v1",
  }));

  return app;
}
