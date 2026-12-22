import { z } from "zod";
import type { Prisma } from "@/generated/prisma/client";
import { QUALIFIKATIONEN } from "./auswahl";
import type { Datenbank } from "./db";
import { eurobetrag, Regelverstoss } from "./eingabe";
import { formatAuftragNr, formatVertragNr } from "./format";
import { nachAnfahrten } from "./notdienst";
import { istPruefauftrag } from "./pruefregel";
import {
  berechneRabatt,
  berechneRechnung,
  type Stundensaetze,
} from "./rechnungsregel";
import { rechnungstage } from "./rechnungstage";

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
        include: { mitarbeiter: { select: { name: true, qualifikation: true } } },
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
    if (istPruefauftrag(auftrag)) {
      throw new Regelverstoss(
        "rechnung",
        "Prüfaufträge sind durch die Jahrespauschale bezahlt und bekommen keine eigene Rechnung.",
      );
    }
    if (auftrag.status !== "erledigt") {
      throw new Regelverstoss(
        "rechnung",
        auftrag.status === "abgerechnet"
          ? "Der Auftrag ist schon abgerechnet."
          : `Der Auftrag ist ${auftrag.status}. Abrechnen lässt er sich erst, wenn er erledigt ist.`,
      );
    }
    const { positionen, betrag, fehlendeSaetze, rabatt } = berechneRechnung(
      auftrag,
      await ladeStundensaetze(tx),
    );
    if (fehlendeSaetze.length > 0) {
      throw new Regelverstoss(
        "rechnung",
        `Es fehlt der Stundensatz für: ${fehlendeSaetze.join(", ")}.`,
      );
    }
    if (rabatt?.entscheidung === null) {
      throw new Regelverstoss(
        "rechnung",
        "Der Inhaber muss erst entscheiden, ob es den Materialrabatt gibt.",
      );
    }
    if (betrag !== gesehenerBetrag) {
      throw new Regelverstoss(
        "rechnung",
        "Der Betrag hat sich inzwischen geändert. Lade die Seite neu und prüf die Rechnung noch einmal.",
      );
    }
    const rechnung = await tx.rechnung.create({
      data: {
        auftragNr,
        ...rechnungstage(jetzt),
        betrag,
        kundenname: auftrag.kunde.name,
        kundenadresse: auftrag.kunde.adresse,
        rabattGewaehrt: rabatt?.entscheidung ?? false,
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

/**
 * BR3 (W1): Erlässt den Zuschlag für die ganze Anfahrt, zu der dieser Einsatz gehört,
 * oder nimmt den Erlass zurück.
 */
export function setzeErlass(db: Datenbank, einsatzId: number, erlassen: boolean) {
  return db.$transaction(async (tx) => {
    const { auftragNr } = await tx.einsatz.findUniqueOrThrow({
      where: { einsatzId },
    });
    const { status, einsaetze } = await ladeLeistung(tx, auftragNr);
    if (status !== "erledigt") {
      throw new Regelverstoss(
        "rechnung",
        `Der Auftrag ist ${status}. Über den Zuschlag entscheidest du, wenn er erledigt und noch nicht abgerechnet ist.`,
      );
    }
    const anfahrt = nachAnfahrten(einsaetze).find((gruppe) =>
      gruppe.einsaetze.some((einsatz) => einsatz.einsatzId === einsatzId),
    );
    await tx.einsatz.updateMany({
      where: { einsatzId: { in: anfahrt?.einsaetze.map((e) => e.einsatzId) } },
      data: { zuschlagErlassen: erlassen },
    });
  });
}

/** BR2: Hält fest, ob der Inhaber den vorgeschlagenen Materialrabatt gewährt. */
export function entscheideRabatt(
  db: Datenbank,
  auftragNr: number,
  gewaehrt: boolean,
) {
  return db.$transaction(async (tx) => {
    const auftrag = await ladeLeistung(tx, auftragNr);
    if (auftrag.status !== "erledigt") {
      throw new Regelverstoss(
        "rechnung",
        `Der Auftrag ist ${auftrag.status}. Über den Rabatt entscheidest du, wenn er erledigt und noch nicht abgerechnet ist.`,
      );
    }
    if (!berechneRabatt(auftrag)) {
      throw new Regelverstoss(
        "rechnung",
        "Den Rabatt gibt es nur für Firmenkunden mit Material über 5.000 € im Einkauf.",
      );
    }
    await tx.auftrag.update({
      where: { auftragNr },
      data: { rabattEntscheidung: gewaehrt },
    });
  });
}

/** Wozu die Rechnung gehört: ein Auftrag (R5) oder ein Wartungsvertrag (R9), nie beides. */
export function herkunft({
  auftragNr,
  vertragNr,
}: {
  auftragNr: number | null;
  vertragNr: number | null;
}) {
  if (auftragNr) {
    return {
      art: "Auftrag",
      nummer: formatAuftragNr(auftragNr),
      ziel: `/auftraege/${auftragNr}`,
    } as const;
  }
  if (!vertragNr) throw new Error("Rechnung ohne Auftrag und Vertrag");
  return {
    art: "Vertrag",
    nummer: formatVertragNr(vertragNr),
    ziel: `/vertraege/${vertragNr}`,
  } as const;
}

export function findeRechnung(
  db: Datenbank,
  schluessel: { rechnungsNr: number } | { auftragNr: number },
) {
  return db.rechnung.findUnique({
    where: schluessel,
    include: { positionen: { orderBy: { positionId: "asc" } } },
  });
}
