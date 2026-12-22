import { z } from "zod";
import type { Prisma } from "@/generated/prisma/client";
import { QUALIFIKATIONEN } from "./auswahl";
import type { Datenbank } from "./db";
import { eurobetrag, Regelverstoss } from "./eingabe";
import { heute } from "./format";
import {
  berechneRechnung,
  type Stundensaetze,
  ZAHLUNGSZIEL_TAGE,
} from "./rechnungsregel";

const SATZ = "Bitte einen Betrag angeben, z. B. 58 oder 58,50.";
const satz = eurobetrag(SATZ).pipe(z.number().positive(SATZ));

export const stundensatzdaten = z.object({
  Lehrling: satz,
  Geselle: satz,
  Meister: satz,
});

export async function ladeStundensaetze(
  db: Datenbank | Prisma.TransactionClient,
): Promise<Stundensaetze> {
  const saetze = await db.stundensatz.findMany();
  return Object.fromEntries(
    saetze.map(({ qualifikation, betrag }) => [qualifikation, betrag]),
  );
}

export function speichereStundensaetze(
  db: Datenbank,
  saetze: z.output<typeof stundensatzdaten>,
) {
  return db.$transaction(
    QUALIFIKATIONEN.map((qualifikation) =>
      db.stundensatz.upsert({
        where: { qualifikation },
        create: { qualifikation, betrag: saetze[qualifikation] },
        update: { betrag: saetze[qualifikation] },
      }),
    ),
  );
}

/** Einsätze und Material eines Auftrags, fertig zum Rechnen. */
export function ladeLeistung(
  db: Datenbank | Prisma.TransactionClient,
  auftragNr: number,
) {
  return db.auftrag.findUniqueOrThrow({
    where: { auftragNr },
    include: {
      kunde: true,
      einsaetze: {
        include: { mitarbeiter: { select: { qualifikation: true } } },
        orderBy: [{ datum: "asc" }, { einsatzId: "asc" }],
      },
      materialverbrauch: {
        include: { material: true },
        orderBy: { verbrauchId: "asc" },
      },
    },
  });
}

/**
 * Erstellt die Rechnung und schließt den Auftrag ab. Der Betrag ist der aus der Vorschau:
 * Hat sich inzwischen etwas geändert, entsteht keine Rechnung, die niemand geprüft hat.
 */
export function erstelleRechnung(
  db: Datenbank,
  auftragNr: number,
  gesehenerBetrag: number,
  jetzt = new Date(),
) {
  return db.$transaction(async (tx) => {
    const auftrag = await ladeLeistung(tx, auftragNr);
    if (auftrag.status !== "erledigt") {
      throw new Regelverstoss(
        "rechnung",
        auftrag.status === "abgerechnet"
          ? "Der Auftrag ist schon abgerechnet."
          : `Der Auftrag ist ${auftrag.status}. Abrechnen lässt er sich erst, wenn er erledigt ist.`,
      );
    }
    const { positionen, betrag, fehlendeSaetze } = berechneRechnung(
      auftrag,
      await ladeStundensaetze(tx),
    );
    if (fehlendeSaetze.length > 0) {
      throw new Regelverstoss(
        "rechnung",
        `Es fehlt der Stundensatz für: ${fehlendeSaetze.join(", ")}.`,
      );
    }
    if (betrag !== gesehenerBetrag) {
      throw new Regelverstoss(
        "rechnung",
        "Der Betrag hat sich inzwischen geändert. Lade die Seite neu und prüf die Rechnung noch einmal.",
      );
    }
    const rechnungsdatum = new Date(heute(jetzt));
    const faelligAm = new Date(rechnungsdatum);
    faelligAm.setUTCDate(faelligAm.getUTCDate() + ZAHLUNGSZIEL_TAGE);
    const rechnung = await tx.rechnung.create({
      data: {
        auftragNr,
        rechnungsdatum,
        faelligAm,
        betrag,
        kundenname: auftrag.kunde.name,
        kundenadresse: auftrag.kunde.adresse,
        positionen: { create: positionen },
      },
    });
    await tx.auftrag.update({
      where: { auftragNr },
      data: { status: "abgerechnet" },
    });
    return rechnung;
  });
}

export function findeRechnung(db: Datenbank, auftragNr: number) {
  return db.rechnung.findUnique({
    where: { auftragNr },
    include: { positionen: { orderBy: { positionId: "asc" } } },
  });
}
