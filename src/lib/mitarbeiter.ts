import type { Prisma } from "@/generated/prisma/client";
import type { Datenbank } from "./db";
import { Regelverstoss } from "./eingabe";
import { mitLehrlingsregel } from "./einsaetze";
import type { MitarbeiterEingabe } from "./mitarbeiter-eingabe";
import { normalerName } from "./name";

export async function ladeMitarbeiter(db: Datenbank) {
  const personen = await db.mitarbeiter.findMany();
  return personen.sort((a, b) => a.name.localeCompare(b.name, "de-DE"));
}

export function findeMitarbeiter(db: Datenbank, mitarbeiterNr: number) {
  return db.mitarbeiter.findUnique({ where: { mitarbeiterNr } });
}

export type Zugangsstand = "eigenes" | "start" | "keiner";

/** Wer sich anmelden kann, nur für den Inhaber. Enthält nie den Prüfwert des Passworts. */
export async function ladeZugangsstand(db: Datenbank) {
  const zugaenge = await db.zugang.findMany({
    select: { mitarbeiterNr: true, startpasswort: true },
  });
  const stand = new Map(zugaenge.map((z) => [z.mitarbeiterNr, z.startpasswort]));
  return (mitarbeiterNr: number): Zugangsstand => {
    const startpasswort = stand.get(mitarbeiterNr);
    return startpasswort === undefined ? "keiner" : startpasswort ? "start" : "eigenes";
  };
}

/** Mit dem Namen meldet man sich an, deshalb darf es ihn nur einmal geben. */
export async function pruefeName(
  tx: Prisma.TransactionClient,
  name: string,
  mitarbeiterNr: number | null,
  feld = "name",
) {
  const personen = await tx.mitarbeiter.findMany({
    select: { mitarbeiterNr: true, name: true },
  });
  const doppelt = personen.some(
    (person) =>
      person.mitarbeiterNr !== mitarbeiterNr &&
      normalerName(person.name) === normalerName(name),
  );
  if (doppelt) {
    throw new Regelverstoss(
      feld,
      "Diesen Namen gibt es schon. Ergänz ihn, z. B. um den zweiten Vornamen.",
    );
  }
}

export function legeMitarbeiterAn(db: Datenbank, eingabe: MitarbeiterEingabe) {
  return db.$transaction(async (tx) => {
    await pruefeName(tx, eingabe.name, null);
    return tx.mitarbeiter.create({ data: eingabe });
  });
}

export function aendereMitarbeiter(
  db: Datenbank,
  mitarbeiterNr: number,
  eingabe: MitarbeiterEingabe,
) {
  return db.$transaction(async (tx) => {
    await pruefeName(tx, eingabe.name, mitarbeiterNr);
    const mitZugang = { rolle: "Inhaber", zugang: { isNot: null } } as const;
    const vorher = await tx.mitarbeiter.count({ where: mitZugang });
    const einsaetze = await tx.einsatz.findMany({ where: { mitarbeiterNr } });
    const auftraege = [...new Set(einsaetze.map((e) => e.auftragNr))];
    // BR1 gilt auch, wenn aus einer Begleitung nachträglich ein Lehrling wird.
    const person = await mitLehrlingsregel(tx, auftraege, "qualifikation", () =>
      tx.mitarbeiter.update({ where: { mitarbeiterNr }, data: eingabe }),
    );
    if ((await tx.mitarbeiter.count({ where: { rolle: "Inhaber" } })) === 0) {
      throw new Regelverstoss(
        "rolle",
        "Mindestens eine Person muss Inhaber bleiben.",
      );
    }
    if (vorher > 0 && (await tx.mitarbeiter.count({ where: mitZugang })) === 0) {
      throw new Regelverstoss("rolle", "Mindestens ein Inhaber braucht einen Zugang.");
    }
    if (!person.qualifikation && einsaetze.length > 0) {
      throw new Regelverstoss(
        "qualifikation",
        "Diese Person hat Einsätze und braucht deshalb eine Qualifikation.",
      );
    }
    return person;
  });
}
