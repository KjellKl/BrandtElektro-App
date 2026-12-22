import { z } from "zod";
import type { Prisma } from "@/generated/prisma/client";
import { REPARATUREN } from "./auftraege";
import type { Datenbank } from "./db";
import { pflichttext, Regelverstoss } from "./eingabe";
import { ohneAuftrag, PRUEFUNGEN, type Pruefart, stehtAn } from "./pruefregel";
import { heutigerTag } from "./rechnungstage";

/** Alles, was zum Berechnen der Prüfungen an einem Vertrag nötig ist. */
export const MIT_PRUEFAUFTRAEGEN = {
  auftraege: {
    where: { OR: [{ prueftNotlicht: true }, { prueftStromkasten: true }] },
    include: { einsaetze: { select: { datum: true } }, reparaturen: REPARATUREN },
    orderBy: { auftragNr: "desc" },
  },
} satisfies Prisma.WartungsvertragInclude;

/** Verträge, bei denen in den nächsten vier Wochen eine Prüfung fällig ist, die eiligste zuerst. */
export async function faelligePruefungen(db: Datenbank, jetzt = new Date()) {
  const heute = heutigerTag(jetzt);
  const vertraege = await db.wartungsvertrag.findMany({
    include: { kunde: true, ...MIT_PRUEFAUFTRAEGEN },
    orderBy: { vertragNr: "asc" },
  });
  return vertraege
    .flatMap((vertrag) => {
      const pruefungen = ohneAuftrag(vertrag)
        .filter((pruefung) => stehtAn(pruefung, heute))
        .sort((a, b) => a.faelligAm.getTime() - b.faelligAm.getTime());
      return pruefungen.length > 0
        ? [{ vertragNr: vertrag.vertragNr, kunde: vertrag.kunde, pruefungen }]
        : [];
    })
    .sort(
      (a, b) =>
        a.pruefungen[0].faelligAm.getTime() - b.pruefungen[0].faelligAm.getTime(),
    );
}

const haken = z.literal("on").optional();

export const pruefauftragsdaten = z
  .object({
    notlicht: haken,
    stromkasten: haken,
    beschreibung: pflichttext("Bitte kurz beschreiben, was zu tun ist.", 2000),
  })
  .refine(({ notlicht, stromkasten }) => notlicht || stromkasten, {
    path: ["pruefungen"],
    error: "Bitte mindestens eine Prüfung wählen.",
  })
  .transform(({ beschreibung, ...gewaehlt }) => ({
    beschreibung,
    arten: PRUEFUNGEN.flatMap(({ art }): Pruefart[] => (gewaehlt[art] ? [art] : [])),
  }));

/** R8: Legt aus dem Vertrag einen Auftrag für die gewählten Prüfungen an. */
export function legePruefauftragAn(
  db: Datenbank,
  vertragNr: number,
  { arten, beschreibung }: z.output<typeof pruefauftragsdaten>,
  jetzt = new Date(),
) {
  const heute = heutigerTag(jetzt);
  return db.$transaction(async (tx) => {
    const vertrag = await tx.wartungsvertrag.findUniqueOrThrow({
      where: { vertragNr },
      include: MIT_PRUEFAUFTRAEGEN,
    });
    const gewaehlt = ohneAuftrag(vertrag).filter(({ art }) => arten.includes(art));
    if (gewaehlt.length === 0 || gewaehlt.length !== arten.length) {
      throw new Regelverstoss(
        "pruefungen",
        "Für diese Prüfung gibt es inzwischen einen Auftrag, oder der Vertrag endet vorher. Lade die Seite neu.",
      );
    }
    const faellig = Math.min(...gewaehlt.map(({ faelligAm }) => faelligAm.getTime()));
    return tx.auftrag.create({
      data: {
        auftragsart: "Wartung",
        beschreibung,
        eingegangenAm: heute,
        // Ist die Prüfung schon überfällig, soll sie sofort gemacht werden.
        faelligAm: new Date(Math.max(faellig, heute.getTime())),
        // Der Kunde zahlt nichts extra, deshalb braucht es kein Angebot (BR4).
        geschaetzteKosten: 0,
        kundenNr: vertrag.kundenNr,
        vertragNr,
        prueftNotlicht: arten.includes("notlicht"),
        prueftStromkasten: arten.includes("stromkasten"),
      },
    });
  });
}
