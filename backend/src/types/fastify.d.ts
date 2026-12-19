import type { Role } from "../config/permissions";

declare module "fastify" {
  interface FastifyRequest {
    user?: {
      id: string;
      nombre: string;
      email: string;
      rol: Role;
    };
  }
}
