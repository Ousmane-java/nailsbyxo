import { PrismaClient } from "@prisma/client";

// Un seul client Prisma (réutilisé entre les rechargements en développement).
// Si DATABASE_URL change dans .env, un nouveau client est créé sans redémarrer le serveur.
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient; prismaUrl?: string };
const url = process.env.DATABASE_URL;

export const db = globalForPrisma.prisma && globalForPrisma.prismaUrl === url ? globalForPrisma.prisma : new PrismaClient();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = db;
  globalForPrisma.prismaUrl = url;
}
