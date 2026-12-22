import { z } from "zod";
import type { Prisma } from "@/generated/prisma/client";
import type { Datenbank } from "./db";
import { Regelverstoss, tag } from "./eingabe";
import { formatAuftragNr, formatRechnungsNr, formatTag, heute } from "./format";
import {
  bisherigeSchritte,
  feldVon,
  type Mahnschritt,
  naechsterSchritt,
  type Rechnungsstatus,
  rechnungsstatusname,
  statusAus,
  type Zahlungsstand,
} from "./mahnregel";
import { passtZurSuche } from "./suche";

export const zahlungsdaten = z.object({
  bezahltAm: tag("Bitte das Datum angeben, an dem das Geld da war."),
});

export const heutigerTag = (jetzt = new Date()) => new Date(heute(jetzt));

/** Alle Rechnungen, die neuesten zuerst. */
export async function sucheRechnungen(
  db: Datenbank,
  { suche = "", status }: { suche?: string; status?: Rechnungsstatus | "unbezahlt" } = {},
) {
  const rechnungen = await db.rechnung.findMany({
    where: { status: status === "unbezahlt" ? { not: "bezahlt" } : status },
    orderBy: { rechnungsNr: "desc" },
  });
  if (!suche.trim()) return rechnungen;
  return rechnungen.filter((rechnung) =>
    passtZurSuche(suche.trim(), [
      formatRechnungsNr(rechnung.rechnungsNr),
      formatAuftragNr(rechnung.auftragNr),
      rechnung.kundenname,
    ]),
  );
}

export type Rechnungszeile = Awaited<ReturnType<typeof sucheRechnungen>>[number];

/** Liest den Stand, lässt ihn prüfen und ändern und schreibt den passenden Status dazu. */
function aendereStand(
  db: Datenbank,
  rechnungsNr: number,
  aenderung: (stand: Zahlungsstand) => Partial<Zahlungsstand>,
) {
  return db.$transaction(async (tx: Prisma.TransactionClient) => {
    const rechnung = await tx.rechnung.findUniqueOrThrow({ where: { rechnungsNr } });
    const daten = aenderung(rechnung);
    await tx.rechnung.update({
      where: { rechnungsNr },
      data: { ...daten, status: statusAus({ ...rechnung, ...daten }) },
    });
  });
}

const VERALTET =
  "Der Stand der Rechnung hat sich inzwischen geändert. Lade die Seite neu.";

/** BR5: Hält fest, dass eine Mahnung verschickt oder der Fall an den Anwalt übergeben wurde. */
export function halteSchrittFest(
  db: Datenbank,
  rechnungsNr: number,
  schritt: Mahnschritt,
  jetzt = new Date(),
) {
  return aendereStand(db, rechnungsNr, (stand) => {
    const naechster = naechsterSchritt(stand);
    if (naechster?.schritt !== schritt) throw new Regelverstoss("rechnung", VERALTET);
    if (naechster.faelligAb > heutigerTag(jetzt)) {
      throw new Regelverstoss(
        "rechnung",
        `Dieser Schritt ist erst ab dem ${formatTag(naechster.faelligAb)} fällig.`,
      );
    }
    return { [feldVon(schritt)]: heutigerTag(jetzt) };
  });
}

export function markiereBezahlt(
  db: Datenbank,
  rechnungsNr: number,
  bezahltAm: Date,
  jetzt = new Date(),
) {
  return aendereStand(db, rechnungsNr, (stand) => {
    if (stand.bezahltAm) throw new Regelverstoss("rechnung", VERALTET);
    if (bezahltAm > heutigerTag(jetzt)) {
      throw new Regelverstoss("bezahltAm", "Das Datum liegt in der Zukunft.");
    }
    if (bezahltAm < stand.rechnungsdatum) {
      throw new Regelverstoss(
        "bezahltAm",
        `Die Rechnung ist erst vom ${formatTag(stand.rechnungsdatum)}.`,
      );
    }
    return { bezahltAm };
  });
}

/** Nimmt den letzten Schritt zurück. Der Status ist der, den die Person auf dem Bildschirm sah. */
export function nimmZurueck(
  db: Datenbank,
  rechnungsNr: number,
  gesehenerStatus: Rechnungsstatus,
) {
  return aendereStand(db, rechnungsNr, (stand) => {
    if (statusAus(stand) !== gesehenerStatus) {
      throw new Regelverstoss("rechnung", VERALTET);
    }
    if (stand.bezahltAm) return { bezahltAm: null };
    const letzter = bisherigeSchritte(stand).at(-1);
    if (!letzter) {
      throw new Regelverstoss(
        "rechnung",
        `Die Rechnung ist ${rechnungsstatusname(gesehenerStatus)}, es gibt nichts zurückzunehmen.`,
      );
    }
    return { [feldVon(letzter.status)]: null };
  });
}
