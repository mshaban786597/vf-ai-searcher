import { PrismaClient } from "@prisma/client";

// Fail fast with a clear, credential-safe message if the DB env var is missing.
// We never log the value itself — only whether it is present.
if (!process.env.DATABASE_URL) {
  throw new Error(
    "DATABASE_URL is not set. Copy .env.example to .env and configure your " +
      "Postgres connection (local Docker: `docker compose up -d`, then port 54322)."
  );
}

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log:
      process.env.NODE_ENV === "development"
        ? ["query", "error", "warn"]
        : ["error"]
  });

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;
