import type { Datenbank } from "./db";
import { Regelverstoss } from "./eingabe";
import { formatKundenNr } from "./format";
import type { KundeEingabe } from "./kunde-eingabe";
import { passtZurSuche } from "./suche";

export async function sucheKunden(db: Datenbank, suche = "") {
  const kunden = await db.kunde.findMany({
    include: { _count: { select: { auftraege: true } } },
  });
  // Sortiert wird hier, damit Umlaute nach deutscher Regel einsortiert sind.
  kunden.sort((a, b) => a.name.localeCompare(b.name, "de-DE"));
  if (!suche.trim()) return kunden;
  return kunden.filter((kunde) =>
    passtZurSuche(suche.trim(), [
      kunde.name,
      kunde.adresse,
      formatKundenNr(kunde.kundenNr),
    ]),
  );
}

export function findeKunde(db: Datenbank, kundenNr: number) {
  return db.kunde.findUnique({
    where: { kundenNr },
    include: {
      vertraege: { orderBy: { vertragNr: "desc" } },
      auftraege: {
        include: { kunde: true },
        orderBy: [{ eingegangenAm: "desc" }, { auftragNr: "desc" }],
      },
    },
  });
}

/** Schlanke Kundenliste für die Auswahl im Auftragsformular. */
export async function kundenZurAuswahl(db: Datenbank) {
  const kunden = await db.kunde.findMany({
    select: { kundenNr: true, name: true, adresse: true, kundentyp: true },
  });
  return kunden.sort((a, b) => a.name.localeCompare(b.name, "de-DE"));
}

export type KundeZurAuswahl = Awaited<
  ReturnType<typeof kundenZurAuswahl>
>[number];

export function aendereKunde(
  db: Datenbank,
  kundenNr: number,
  eingabe: KundeEingabe,
) {
  return db.$transaction(async (tx) => {
    if (
      eingabe.kundentyp !== "Firma" &&
      (await tx.wartungsvertrag.count({ where: { kundenNr } })) > 0
    ) {
      throw new Regelverstoss(
        "kundentyp",
        "Der Kunde hat einen Wartungsvertrag. Den gibt es nur für Firmenkunden.",
      );
    }
    return tx.kunde.update({ where: { kundenNr }, data: eingabe });
  });
}
