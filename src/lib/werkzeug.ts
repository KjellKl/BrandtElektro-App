import type { Prisma } from "@/generated/prisma/client";
import type { Standort } from "./auswahl";
import type { Datenbank } from "./db";
import { Regelverstoss } from "./eingabe";
import { formatWerkzeugNr } from "./format";
import { heutigerTag } from "./rechnungstage";
import { passtZurSuche } from "./suche";
import type { WerkzeugEingabe } from "./werkzeug-eingabe";

// R6: Ein Werkzeug ist bei höchstens einem Mitarbeiter. Ohne Mitarbeiter liegt es in der Werkstatt.

type Transaktion = Prisma.TransactionClient;
/** Wer das Werkzeug hat, null für die Werkstatt. */
type Traeger = number | null;

const MIT_PERSON = { mitarbeiter: { select: { name: true } } } as const;

/** Standort, Person und Datum gehören zusammen und werden nur hier gesetzt. */
const platz = (mitarbeiterNr: Traeger, jetzt: Date) =>
  mitarbeiterNr === null
    ? { mitarbeiterNr, standort: "Werkstatt" as const, entnommenAm: null }
    : { mitarbeiterNr, standort: "Bus" as const, entnommenAm: heutigerTag(jetzt) };

export async function sucheWerkzeug(
  db: Datenbank,
  { suche = "", standort }: { suche?: string; standort?: Standort } = {},
) {
  const werkzeug = await db.werkzeug.findMany({
    where: { standort },
    include: MIT_PERSON,
  });
  return werkzeug
    .filter(({ bezeichnung, werkzeugNr, mitarbeiter }) =>
      passtZurSuche(suche.trim(), [
        bezeichnung,
        formatWerkzeugNr(werkzeugNr),
        mitarbeiter?.name ?? "",
      ]),
    )
    .sort(
      (a, b) =>
        // „Bohrhammer 2“ steht vor „Bohrhammer 10“.
        a.bezeichnung.localeCompare(b.bezeichnung, "de-DE", { numeric: true }) ||
        a.werkzeugNr - b.werkzeugNr,
    );
}

export type Werkzeug = Awaited<ReturnType<typeof sucheWerkzeug>>[number];

export function findeWerkzeug(db: Datenbank, werkzeugNr: number) {
  return db.werkzeug.findUnique({ where: { werkzeugNr }, include: MIT_PERSON });
}

/** Neues Werkzeug liegt zuerst in der Werkstatt. */
export function legeWerkzeugAn(db: Datenbank, eingabe: { bezeichnung: string }) {
  return db.werkzeug.create({ data: eingabe });
}

/**
 * Gibt das Werkzeug weiter, aber nur, wenn es noch dort ist, wo die Person es gesehen hat.
 * Tippen zwei gleichzeitig, bekommt es der Erste und der Zweite eine Meldung.
 */
async function gibWeiter(
  tx: Transaktion,
  werkzeugNr: number,
  von: Traeger,
  an: Traeger,
  feld: string,
  jetzt: Date,
) {
  const { mitarbeiterNr, mitarbeiter } = await tx.werkzeug.findUniqueOrThrow({
    where: { werkzeugNr },
    include: MIT_PERSON,
  });
  // Schon dort, z. B. nach doppeltem Tippen. Das Datum bleibt dann stehen.
  if (mitarbeiterNr === an) return;
  if (mitarbeiterNr !== von) {
    throw new Regelverstoss(
      feld,
      mitarbeiter
        ? `Inzwischen hat es ${mitarbeiter.name}.`
        : "Es liegt inzwischen in der Werkstatt.",
    );
  }
  await tx.werkzeug.update({ where: { werkzeugNr }, data: platz(an, jetzt) });
}

/** Entnehmen aus der Werkstatt oder übernehmen von der Person, bei der es bisher war. */
export function nimmWerkzeug(
  db: Datenbank,
  werkzeugNr: number,
  mitarbeiterNr: number,
  bisher: Traeger,
  jetzt = new Date(),
) {
  return db.$transaction((tx) =>
    gibWeiter(tx, werkzeugNr, bisher, mitarbeiterNr, "werkzeug", jetzt),
  );
}

/** Zurück in die Werkstatt. Das geht nur mit Werkzeug, das die Person selbst hat. */
export function gibWerkzeugZurueck(
  db: Datenbank,
  werkzeugNr: number,
  mitarbeiterNr: number,
  jetzt = new Date(),
) {
  return db.$transaction((tx) =>
    gibWeiter(tx, werkzeugNr, mitarbeiterNr, null, "werkzeug", jetzt),
  );
}

/** Für Planung und Inhaber: umbenennen und für andere eintragen, wer das Werkzeug hat. */
export function aendereWerkzeug(
  db: Datenbank,
  werkzeugNr: number,
  bisher: Traeger,
  { bezeichnung, mitarbeiterNr }: WerkzeugEingabe,
  jetzt = new Date(),
) {
  return db.$transaction(async (tx) => {
    // Nur wer den Platz im Formular geändert hat, ändert ihn auch.
    if (mitarbeiterNr !== bisher) {
      await gibWeiter(tx, werkzeugNr, bisher, mitarbeiterNr, "mitarbeiterNr", jetzt);
    }
    await tx.werkzeug.update({ where: { werkzeugNr }, data: { bezeichnung } });
  });
}

export function entferneWerkzeug(db: Datenbank, werkzeugNr: number) {
  return db.werkzeug.delete({ where: { werkzeugNr } });
}
