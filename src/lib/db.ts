import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
  sqliteConfigured: boolean | undefined;
};

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
  });

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}

export async function ensureSqliteConcurrencyPragmas(client: PrismaClient = prisma) {
  if (globalForPrisma.sqliteConfigured && client === prisma) {
    return;
  }
  const url = process.env.DATABASE_URL || "";
  if (url.startsWith("file:")) {
    try {
      await client.$queryRawUnsafe("PRAGMA journal_mode = WAL;");
      await client.$queryRawUnsafe("PRAGMA busy_timeout = 5000;");
      await client.$queryRawUnsafe("PRAGMA foreign_keys = ON;");
      if (client === prisma) {
        globalForPrisma.sqliteConfigured = true;
      }
    } catch {
      // Ignore pragma errors if using a non-SQLite database
    }
  }
}
