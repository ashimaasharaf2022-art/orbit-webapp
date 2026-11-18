import {PrismaClient} from "@prisma/client";

// One shared Prisma client for the whole app (avoids opening a new connection on every hot reload).
const g=globalThis as unknown as {__orbitPrisma?:PrismaClient};
export const prisma:PrismaClient=g.__orbitPrisma??(g.__orbitPrisma=new PrismaClient());
