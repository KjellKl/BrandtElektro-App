import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";
import { PrismaClient } from "@/generated/prisma/client";

export function verbinde(url = process.env.DATABASE_URL ?? "file:./dev.db") {
  return new PrismaClient({ adapter: new PrismaBetterSqlite3({ url }) });
}

export type Datenbank = ReturnType<typeof verbinde>;

// Beim Entwickeln lädt Next.js Dateien neu. Die Verbindung bleibt dabei dieselbe.
const global = globalThis as unknown as { db?: Datenbank };
export const db = global.db ?? verbinde();
if (process.env.NODE_ENV !== "production") global.db = db;
