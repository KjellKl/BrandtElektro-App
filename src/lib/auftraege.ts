import type { Prisma } from "@/generated/prisma/client";
import { istAngebotOffen } from "./angebotsregel";
import type { AuftragEingabe } from "./auftrag-eingabe";
import type { Auftragsart, Status } from "./auswahl";
import type { Datenbank } from "./db";
import { Regelverstoss } from "./eingabe";
import { formatAuftragNr, formatKundenNr } from "./format";
import { istPruefauftrag } from "./pruefregel";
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

/**
 * Ändert nur die Angaben aus dem Formular. Status, Termin und Protokoll bleiben, wie sie sind.
 * Ändern sich Kunde, Auftragsart oder Beschreibung, passt ein unterschriebenes Angebot nicht mehr dazu.
 */
export function aendereAuftrag(
  db: Datenbank,
  auftragNr: number,
  { auftrag, kunde }: AuftragEingabe,
) {
  return db.$transaction(async (tx) => {
    const vorher = await tx.auftrag.findUniqueOrThrow({ where: { auftragNr } });
    if (vorher.status === "abgerechnet") {
      throw new Regelverstoss(
        "beschreibung",
        "Der Auftrag ist schon abgerechnet und lässt sich nicht mehr ändern.",
      );
    }
    if (
      !istPruefauftrag(vorher) &&
      auftrag.geschaetzteKosten === null &&
      vorher.geschaetzteKosten !== null &&
      vorher.status !== "offen"
    ) {
      throw new Regelverstoss(
        "geschaetzteKosten",
        "Der Auftrag ist schon eingeplant und braucht deshalb eine Schätzung.",
      );
    }
    if (
      vorher.vertragNr !== null &&
      (kunde.kundeModus === "neu" || kunde.kundenNr !== vorher.kundenNr)
    ) {
      throw new Regelverstoss(
        "kundenNr",
        "Der Auftrag gehört zu einem Wartungsvertrag, der Kunde steht deshalb fest.",
      );
    }
    // Umfang und Kosten eines Prüfauftrags gibt der Vertrag vor.
    const festes = istPruefauftrag(vorher)
      ? {
          auftragsart: vorher.auftragsart,
          geschaetzteKosten: vorher.geschaetzteKosten,
        }
      : {};
    const nachher = await tx.auftrag.update({
      where: { auftragNr },
      data: { ...auftrag, ...festes, kunde: kundeVerknuepfen(kunde) },
    });
    const inhaltNeu =
      nachher.kundenNr !== vorher.kundenNr ||
      nachher.auftragsart !== vorher.auftragsart ||
      nachher.beschreibung !== vorher.beschreibung;
    // Der Rabatt (BR2) wurde für den bisherigen Kunden entschieden.
    if (nachher.kundenNr !== vorher.kundenNr) {
      await tx.auftrag.update({
        where: { auftragNr },
        data: { rabattEntscheidung: null },
      });
    }
    if (inhaltNeu && istAngebotOffen(vorher.status)) {
      await tx.angebot.updateMany({
        where: { auftragNr },
        data: { unterschriebenKunde: false, unterschriebenInhaber: false },
      });
    }
    return nachher;
  });
}

/** Reparaturaufträge aus einer Prüfung, so viel wie die Listen brauchen. */
export const REPARATUREN = {
  select: { auftragNr: true, beschreibung: true, status: true },
  orderBy: { auftragNr: "asc" },
} satisfies Prisma.Auftrag$reparaturenArgs;

export function findeAuftrag(db: Datenbank, auftragNr: number) {
  return db.auftrag.findUnique({
    where: { auftragNr },
    include: {
      kunde: true,
      angebot: true,
      rechnung: true,
      reparaturen: REPARATUREN,
    },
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
