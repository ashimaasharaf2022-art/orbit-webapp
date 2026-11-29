import { PrismaClient } from "@prisma/client";

// Shared Prisma Client instance for the Orbit application.
const globalForPrisma = globalThis as unknown as {
  __orbitPrisma?: PrismaClient;
};

export const prisma: PrismaClient =
  globalForPrisma.__orbitPrisma ?? new PrismaClient();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.__orbitPrisma = prisma;
}
