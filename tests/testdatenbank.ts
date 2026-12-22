import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { verbinde } from "@/lib/db";

/** Leere Datenbank mit allen Migrationen, getrennt von dev.db. */
export function neueTestdatenbank() {
  const ordner = mkdtempSync(path.join(tmpdir(), "brandt-test-"));
  const url = `file:${path.join(ordner, "test.db")}`;
  execFileSync("npx", ["prisma", "migrate", "deploy"], {
    env: { ...process.env, DATABASE_URL: url },
    stdio: "pipe",
  });
  const db = verbinde(url);
  return {
    db,
    url,
    async aufraeumen() {
      await db.$disconnect();
      rmSync(ordner, { recursive: true, force: true });
    },
  };
}
