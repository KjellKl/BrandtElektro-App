import type { AuftragEingabe } from "./auftrag-eingabe";
import type { Auftragsart, Status } from "./auswahl";
import type { Datenbank } from "./db";
import { formatAuftragNr, formatKundenNr } from "./format";
import { passtZurSuche } from "./suche";

function kundeVerknuepfen(kunde: AuftragEingabe["kunde"]) {
  if (kunde.kundeModus === "bestehend") {
    return { connect: { kundenNr: kunde.kundenNr } };
  }
  const { name, adresse, kundentyp, stammkunde, kundeSeit } = kunde;
  return { create: { name, adresse, kundentyp, stammkunde, kundeSeit } };
}

/** Legt den Auftrag an, bei Bedarf zusammen mit dem Kunden: entweder beides oder nichts. */
export function legeAuftragAn(db: Datenbank, { auftrag, kunde }: AuftragEingabe) {
  return db.auftrag.create({
    data: { ...auftrag, kunde: kundeVerknuepfen(kunde) },
  });
}

/** Ändert nur die Angaben aus dem Formular. Status, Termin und Protokoll bleiben, wie sie sind. */
export function aendereAuftrag(
  db: Datenbank,
  auftragNr: number,
  { auftrag, kunde }: AuftragEingabe,
) {
  return db.auftrag.update({
    where: { auftragNr },
    data: { ...auftrag, kunde: kundeVerknuepfen(kunde) },
  });
}

export function findeAuftrag(db: Datenbank, auftragNr: number) {
  return db.auftrag.findUnique({
    where: { auftragNr },
    include: { kunde: true },
  });
}

export type Auftragsfilter = {
  suche?: string;
  status?: Status;
  auftragsart?: Auftragsart;
};

export async function sucheAuftraege(
  db: Datenbank,
  { suche = "", status, auftragsart }: Auftragsfilter = {},
) {
  const auftraege = await db.auftrag.findMany({
    where: { status, auftragsart },
    include: { kunde: true },
    orderBy: [{ eingegangenAm: "desc" }, { auftragNr: "desc" }],
  });
  if (!suche.trim()) return auftraege;
  return auftraege.filter((auftrag) =>
    passtZurSuche(suche.trim(), [
      formatAuftragNr(auftrag.auftragNr),
      auftrag.beschreibung,
      auftrag.kunde.name,
      auftrag.kunde.adresse,
      formatKundenNr(auftrag.kunde.kundenNr),
    ]),
  );
}
