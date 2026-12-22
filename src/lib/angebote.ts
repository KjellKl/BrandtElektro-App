import { z } from "zod";
import type { Prisma } from "@/generated/prisma/client";
import { istAngebotOffen } from "./angebotsregel";
import type { Datenbank } from "./db";
import { eurobetrag, Regelverstoss } from "./eingabe";
import { istPruefauftrag } from "./pruefregel";

const BETRAG = "Bitte einen Betrag angeben, z. B. 1850 oder 1850,50.";

export const angebotsdaten = z.object({
  betrag: eurobetrag(BETRAG).pipe(z.number().positive(BETRAG)),
});

export const UNTERZEICHNER = ["kunde", "inhaber"] as const;
export type Unterzeichner = (typeof UNTERZEICHNER)[number];

async function pruefeOffen(tx: Prisma.TransactionClient, auftragNr: number) {
  const auftrag = await tx.auftrag.findUniqueOrThrow({ where: { auftragNr } });
  const { status } = auftrag;
  if (istPruefauftrag(auftrag)) {
    throw new Regelverstoss(
      "betrag",
      "Prüfaufträge sind durch die Jahrespauschale bezahlt und brauchen kein Angebot.",
    );
  }
  if (!istAngebotOffen(status)) {
    throw new Regelverstoss(
      "betrag",
      `Der Auftrag ist schon ${status}, das Angebot lässt sich nicht mehr ändern.`,
    );
  }
}

/** Erstellt das Angebot oder ändert den Betrag. Ein neuer Betrag braucht neue Unterschriften. */
export function speichereAngebot(
  db: Datenbank,
  auftragNr: number,
  betrag: number,
) {
  return db.$transaction(async (tx) => {
    await pruefeOffen(tx, auftragNr);
    const bisher = await tx.angebot.findUnique({ where: { auftragNr } });
    if (bisher?.betrag === betrag) return;
    await tx.angebot.upsert({
      where: { auftragNr },
      create: { auftragNr, betrag },
      update: {
        betrag,
        erstelltAm: new Date(),
        unterschriebenKunde: false,
        unterschriebenInhaber: false,
      },
    });
  });
}

/**
 * Hält eine Unterschrift fest oder nimmt sie zurück. Der Betrag ist der, den die Person
 * auf dem Bildschirm sah: Hat ihn inzwischen jemand geändert, gilt die Unterschrift nicht.
 */
export function setzeUnterschrift(
  db: Datenbank,
  auftragNr: number,
  wer: Unterzeichner,
  unterschrieben: boolean,
  gesehenerBetrag: number,
) {
  return db.$transaction(async (tx) => {
    await pruefeOffen(tx, auftragNr);
    const { betrag } = await tx.angebot.findUniqueOrThrow({
      where: { auftragNr },
    });
    if (betrag !== gesehenerBetrag) {
      throw new Regelverstoss(
        "betrag",
        "Der Betrag wurde inzwischen geändert. Lade die Seite neu und prüf ihn noch einmal.",
      );
    }
    if (!unterschrieben) {
      const begonnen =
        (await tx.einsatz.count({
          where: { auftragNr, erfasstAm: { not: null } },
        })) + (await tx.materialverbrauch.count({ where: { auftragNr } }));
      if (begonnen > 0) {
        throw new Regelverstoss(
          "betrag",
          "Die Arbeit hat schon begonnen, die Unterschrift lässt sich nicht mehr zurücknehmen.",
        );
      }
    }
    await tx.angebot.update({
      where: { auftragNr },
      data:
        wer === "kunde"
          ? { unterschriebenKunde: unterschrieben }
          : { unterschriebenInhaber: unterschrieben },
    });
  });
}
