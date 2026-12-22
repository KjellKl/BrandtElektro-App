import { mkdtempSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { verbinde } from "@/lib/db";
import { raeumeAuf, sichere } from "@/lib/sicherung";
import { neueTestdatenbank } from "./testdatenbank";

describe("Datensicherung", () => {
  const { db, aufraeumen } = neueTestdatenbank();
  const ordner = mkdtempSync(path.join(tmpdir(), "brandt-sicherung-"));
  afterAll(async () => {
    rmSync(ordner, { recursive: true });
    await aufraeumen();
  });
  // In Deutschland schon der 11. Januar.
  const NACHTS = new Date("2027-01-10T23:10:00Z");

  it("eine vollständige Kopie je Tag, nur für den Besitzer lesbar", async () => {
    await db.mitarbeiter.create({ data: { name: "Mia", rolle: "Inhaber" } });
    expect(await sichere(db, ordner, NACHTS)).toBe("brandt-2027-01-11.db");
    const datei = path.join(ordner, "brandt-2027-01-11.db");
    expect(statSync(datei).mode & 0o777).toBe(0o600);
    await db.mitarbeiter.create({ data: { name: "Später", rolle: "Buero" } });
    expect(await sichere(db, ordner, NACHTS)).toBeNull();
    const kopie = verbinde(`file:${datei}`);
    expect((await kopie.mitarbeiter.findMany()).map((m) => m.name)).toEqual(["Mia"]);
    await kopie.$disconnect();
  });

  it("vor einem Update gibt es eine eigene Datei, Reste eines Abbruchs stören nicht", async () => {
    writeFileSync(path.join(ordner, "vor-update-2027-01-11.db.unfertig"), "kaputt");
    expect(await sichere(db, ordner, NACHTS, "vor-update")).toBe("vor-update-2027-01-11.db");
    expect(readdirSync(ordner).sort()).toEqual(["brandt-2027-01-11.db", "vor-update-2027-01-11.db"]);
  });

  it("räumt nach 30 Tagen auf, aber nur eigene tägliche Sicherungen", async () => {
    for (const name of ["brandt-2026-12-11.db", "brandt-2026-12-12.db", "brandt-2020-01-01-wichtig.db"]) {
      writeFileSync(path.join(ordner, name), "");
    }
    expect(await raeumeAuf(ordner, NACHTS)).toEqual(["brandt-2026-12-11.db"]);
    expect(readdirSync(ordner)).toContain("brandt-2026-12-12.db");
    expect(readdirSync(ordner)).toContain("brandt-2020-01-01-wichtig.db");
  });

  it("ohne Ordner gibt es einen Fehler statt stiller Lücken", async () => {
    await expect(sichere(db, path.join(ordner, "fehlt"), NACHTS)).rejects.toThrow(/ENOENT/);
  });
});
