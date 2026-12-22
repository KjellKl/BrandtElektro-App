import type { Datenbank } from "./db";
import { Regelverstoss } from "./eingabe";
import { mitLehrlingsregel } from "./einsaetze";
import type { MitarbeiterEingabe } from "./mitarbeiter-eingabe";

export async function ladeMitarbeiter(db: Datenbank) {
  const personen = await db.mitarbeiter.findMany();
  return personen.sort((a, b) => a.name.localeCompare(b.name, "de-DE"));
}

export function findeMitarbeiter(db: Datenbank, mitarbeiterNr: number) {
  return db.mitarbeiter.findUnique({ where: { mitarbeiterNr } });
}

export function legeMitarbeiterAn(db: Datenbank, eingabe: MitarbeiterEingabe) {
  return db.mitarbeiter.create({ data: eingabe });
}

/** Beim allerersten Start gibt es noch niemanden, der Mitarbeiter anlegen dürfte. */
export function legeErstenInhaberAn(
  db: Datenbank,
  { name, qualifikation }: Omit<MitarbeiterEingabe, "rolle">,
) {
  return db.$transaction(async (tx) => {
    if ((await tx.mitarbeiter.count()) > 0) {
      throw new Regelverstoss("name", "Es gibt schon Mitarbeiter. Lade die Seite neu.");
    }
    return tx.mitarbeiter.create({
      data: { name, qualifikation, rolle: "Inhaber" },
    });
  });
}

export function aendereMitarbeiter(
  db: Datenbank,
  mitarbeiterNr: number,
  eingabe: MitarbeiterEingabe,
) {
  return db.$transaction(async (tx) => {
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
    if (!person.qualifikation && einsaetze.length > 0) {
      throw new Regelverstoss(
        "qualifikation",
        "Diese Person hat Einsätze und braucht deshalb eine Qualifikation.",
      );
    }
    return person;
  });
}
