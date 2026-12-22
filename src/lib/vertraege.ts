import { z } from "zod";
import type { Prisma } from "@/generated/prisma/client";
import type { Datenbank } from "./db";
import { eurobetrag, Regelverstoss, tag } from "./eingabe";
import { formatTag } from "./format";
import { MIT_PRUEFAUFTRAEGEN } from "./pruefungen";
import { heutigerTag, rechnungstage } from "./rechnungstage";
import type { Position } from "./rechnungsregel";
import { ersteAbrechnung, letzterTag, offeneJahre } from "./vertragsregel";

const PAUSCHALE = "Bitte einen Betrag angeben, z. B. 480 oder 480,50.";
const wahlfreierTag = z.preprocess(
  (wert) => (wert === "" || wert === undefined ? null : wert),
  tag("Bitte ein gültiges Datum angeben.").nullable(),
);

export const vertragsdaten = z.object({
  jahrespauschale: eurobetrag(PAUSCHALE).pipe(z.number().positive(PAUSCHALE)),
  // Fängt vertippte Jahre wie 0026 ab.
  beginn: tag("Bitte angeben, wann der Vertrag beginnt.").refine(
    (beginn) => beginn.getUTCFullYear() >= 1950,
    "Bitte das Jahr prüfen.",
  ),
  ende: wahlfreierTag,
  letztePruefungNotlicht: wahlfreierTag,
  letztePruefungStromkasten: wahlfreierTag,
  /** Nur nötig, wenn der Vertrag schon läuft. */
  laufendesBezahlt: z.enum(["ja", "nein"]).optional(),
});
export type VertragEingabe = z.output<typeof vertragsdaten>;

function pruefe(eingabe: VertragEingabe, heute: Date) {
  if (eingabe.ende && eingabe.ende <= eingabe.beginn) {
    throw new Regelverstoss("ende", "Das Ende muss nach dem Beginn liegen.");
  }
  for (const feld of ["letztePruefungNotlicht", "letztePruefungStromkasten"] as const) {
    const datum = eingabe[feld];
    if (datum && datum > heute) {
      throw new Regelverstoss(feld, "Das Datum liegt in der Zukunft.");
    }
  }
}

function abrechnungAb({ beginn, laufendesBezahlt }: VertragEingabe, heute: Date) {
  if (beginn < heute && !laufendesBezahlt) {
    throw new Regelverstoss(
      "laufendesBezahlt",
      "Bitte angeben, sonst zahlt der Kunde womöglich doppelt.",
    );
  }
  return ersteAbrechnung(beginn, beginn < heute && laufendesBezahlt === "ja", heute);
}

const felder = ({
  jahrespauschale,
  beginn,
  ende,
  letztePruefungNotlicht,
  letztePruefungStromkasten,
}: VertragEingabe) => ({
  jahrespauschale,
  beginn,
  ende,
  letztePruefungNotlicht,
  letztePruefungStromkasten,
});

/** R7: Wartungsverträge gibt es nur für Firmenkunden, je Kunde beliebig viele. */
export function legeVertragAn(
  db: Datenbank,
  kundenNr: number,
  eingabe: VertragEingabe,
  jetzt = new Date(),
) {
  const heute = heutigerTag(jetzt);
  return db.$transaction(async (tx) => {
    const kunde = await tx.kunde.findUniqueOrThrow({ where: { kundenNr } });
    if (kunde.kundentyp !== "Firma") {
      throw new Regelverstoss("kunde", "Wartungsverträge gibt es nur für Firmenkunden.");
    }
    pruefe(eingabe, heute);
    return tx.wartungsvertrag.create({
      data: { ...felder(eingabe), kundenNr, abrechnungAb: abrechnungAb(eingabe, heute) },
    });
  });
}

/** Ob das laufende Vertragsjahr beim Eintragen als schon abgerechnet angegeben wurde. */
export const giltAlsBezahlt = (
  vertrag: { beginn: Date; abrechnungAb: Date },
  heute: Date,
) => vertrag.beginn < heute && vertrag.abrechnungAb > heute;

export function aendereVertrag(
  db: Datenbank,
  vertragNr: number,
  eingabe: VertragEingabe,
  jetzt = new Date(),
) {
  const heute = heutigerTag(jetzt);
  return db.$transaction(async (tx) => {
    const vorher = await tx.wartungsvertrag.findUniqueOrThrow({
      where: { vertragNr },
      include: { _count: { select: { rechnungen: true } } },
    });
    pruefe(eingabe, heute);
    const beginnNeu = eingabe.beginn.getTime() !== vorher.beginn.getTime();
    const abgerechnet = vorher._count.rechnungen > 0;
    if (abgerechnet && beginnNeu) {
      throw new Regelverstoss(
        "beginn",
        `Es gibt schon eine Rechnung, der Beginn bleibt beim ${formatTag(vorher.beginn)}.`,
      );
    }
    // Ohne neue Angabe bleibt der Start der Abrechnung stehen, sonst gingen vergessene Jahre verloren.
    const angabeNeu =
      eingabe.laufendesBezahlt !== undefined &&
      (eingabe.laufendesBezahlt === "ja") !== giltAlsBezahlt(vorher, heute);
    const neuRechnen = !abgerechnet && (beginnNeu || angabeNeu);
    await tx.wartungsvertrag.update({
      where: { vertragNr },
      data: {
        ...felder(eingabe),
        ...(neuRechnen && { abrechnungAb: abrechnungAb(eingabe, heute) }),
      },
    });
  });
}

export function findeVertrag(db: Datenbank | Prisma.TransactionClient, vertragNr: number) {
  return db.wartungsvertrag.findUnique({
    where: { vertragNr },
    include: {
      kunde: true,
      rechnungen: { orderBy: { vertragsjahr: "desc" } },
      ...MIT_PRUEFAUFTRAEGEN,
    },
  });
}

type MitRechnungen = { rechnungen: { vertragsjahr: Date | null }[] };
/** Vertragsjahre, für die es schon eine Rechnung gibt. */
export const abgerechneteJahre = ({ rechnungen }: MitRechnungen) =>
  rechnungen.flatMap(({ vertragsjahr }) => vertragsjahr ?? []);

/** Verträge, bei denen ein begonnenes Jahr noch nicht abgerechnet ist. */
export async function faelligeVertraege(db: Datenbank, jetzt = new Date()) {
  const vertraege = await db.wartungsvertrag.findMany({
    include: { kunde: true, rechnungen: { select: { vertragsjahr: true } } },
    orderBy: { vertragNr: "asc" },
  });
  return vertraege.flatMap((vertrag) => {
    const offen = offeneJahre(vertrag, abgerechneteJahre(vertrag), heutigerTag(jetzt));
    return offen.length > 0 ? [{ ...vertrag, seit: offen[0] }] : [];
  });
}

export const pauschalposition = (
  { beginn, jahrespauschale }: { beginn: Date; jahrespauschale: number },
  jahr: Date,
): Position => ({
  art: "Pauschale",
  bezeichnung: `Wartungspauschale ${formatTag(jahr)} bis ${formatTag(letzterTag(beginn, jahr))}`,
  menge: 1,
  einheit: "Jahr",
  einzelpreis: null,
  betrag: jahrespauschale,
});

/**
 * R9: Erstellt die Rechnung für das älteste offene Vertragsjahr.
 * Jahr und Betrag sind die aus der Vorschau, damit nichts entsteht, was niemand geprüft hat.
 */
export function rechneVertragAb(
  db: Datenbank,
  vertragNr: number,
  gesehen: { jahr: Date; betrag: number },
  jetzt = new Date(),
) {
  return db.$transaction(async (tx) => {
    const vertrag = await tx.wartungsvertrag.findUniqueOrThrow({
      where: { vertragNr },
      include: { kunde: true, rechnungen: { select: { vertragsjahr: true } } },
    });
    const [jahr] = offeneJahre(vertrag, abgerechneteJahre(vertrag), heutigerTag(jetzt));
    if (
      jahr?.getTime() !== gesehen.jahr.getTime() ||
      vertrag.jahrespauschale !== gesehen.betrag
    ) {
      throw new Regelverstoss(
        "rechnung",
        "Der Vertrag oder seine Rechnungen haben sich inzwischen geändert. Lade die Seite neu und prüf die Rechnung noch einmal.",
      );
    }
    return tx.rechnung.create({
      data: {
        ...rechnungstage(jetzt),
        vertragNr,
        vertragsjahr: jahr,
        betrag: vertrag.jahrespauschale,
        kundenname: vertrag.kunde.name,
        kundenadresse: vertrag.kunde.adresse,
        positionen: { create: pauschalposition(vertrag, jahr) },
      },
    });
  });
}
