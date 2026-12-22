import { chmod, readdir, rename, rm } from "node:fs/promises";
import path from "node:path";
import { type Datenbank, verbinde } from "./db";
import { heute } from "./format";
import { heutigerTag } from "./rechnungstage";
import { plusTage } from "./woche";

export const AUFBEWAHREN_TAGE = 30;
const TAEGLICH = /^brandt-(\d{4}-\d{2}-\d{2})\.db$/;

/**
 * Sichert die laufende Datenbank in eine Datei je Tag und Zweck. Die Datei bekommt ihren Namen
 * erst, wenn die Kopie geprüft ist. Gibt null zurück, wenn es sie schon gibt.
 */
export async function sichere(
  db: Datenbank,
  ordner: string,
  jetzt = new Date(),
  zweck: "brandt" | "vor-update" = "brandt",
) {
  const name = `${zweck}-${heute(jetzt)}.db`;
  if ((await readdir(ordner)).includes(name)) return null;
  const ziel = path.join(ordner, name);
  const entwurf = `${ziel}.unfertig`;
  await rm(entwurf, { force: true });
  await db.$executeRaw`VACUUM INTO ${entwurf}`;
  await chmod(entwurf, 0o600);

  const kopie = verbinde(`file:${entwurf}`);
  try {
    const pruefung = await kopie.$queryRaw<{ integrity_check: string }[]>`PRAGMA integrity_check`;
    if (pruefung[0]?.integrity_check !== "ok") throw new Error("Die Sicherung ist beschädigt.");
    // Schlägt fehl, wenn die Kopie leer ist.
    await kopie.mitarbeiter.count();
  } finally {
    await kopie.$disconnect();
  }
  await rename(entwurf, ziel);
  return name;
}

/** Löscht tägliche Sicherungen, die älter als 30 Tage sind. Alles andere im Ordner bleibt. */
export async function raeumeAuf(ordner: string, jetzt = new Date()) {
  const grenze = plusTage(heutigerTag(jetzt), -AUFBEWAHREN_TAGE).toISOString().slice(0, 10);
  const alte = (await readdir(ordner)).filter((name) => {
    const tag = TAEGLICH.exec(name)?.[1];
    return tag !== undefined && tag < grenze;
  });
  for (const name of alte) await rm(path.join(ordner, name));
  return alte;
}
