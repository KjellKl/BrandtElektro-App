import { z } from "zod";
import type { Datenbank } from "./db";
import { pflichttext, Regelverstoss } from "./eingabe";
import { holeEinsatz, type Person } from "./erfassung";
import { heute, tagAlsText } from "./format";
import { istPruefauftrag, PRUEFUNGEN } from "./pruefregel";
import { heutigerTag } from "./rechnungstage";
import { einheitlich } from "./zeilen";

// Meeting 2: Jede Prüfung bekommt ein Protokoll, Defekte werden ein eigener Reparaturauftrag.

export const protokolldaten = z.object({
  protokoll: pflichttext("Bitte festhalten, was geprüft wurde.", 5000).transform(einheitlich),
});
export const defektdaten = z.object({
  defekt: pflichttext("Bitte den Defekt kurz beschreiben.", 2000).transform(einheitlich),
});

type Transaktion = Parameters<typeof holeEinsatz>[0];

async function holePruefeinsatz(
  tx: Transaktion,
  einsatzId: number,
  person: Person,
  jetzt: Date,
) {
  const einsatz = await holeEinsatz(tx, einsatzId, person);
  if (!istPruefauftrag(einsatz.auftrag)) {
    throw new Regelverstoss("auftrag", "Ein Protokoll gibt es nur bei Prüfaufträgen.");
  }
  if (tagAlsText(einsatz.datum) > heute(jetzt)) {
    throw new Regelverstoss("auftrag", "Der Einsatz liegt noch in der Zukunft.");
  }
  return einsatz;
}

/**
 * Speichert das gemeinsame Protokoll des Prüfauftrags. bisher ist der Text, den die Person
 * vor ihrer Änderung sah: So überschreibt niemand, was jemand anderes inzwischen eingetragen hat.
 */
export function speichereProtokoll(
  db: Datenbank,
  einsatzId: number,
  person: Person,
  { protokoll, bisher }: { protokoll: string; bisher: string },
  jetzt = new Date(),
) {
  return db.$transaction(async (tx) => {
    const { auftrag, auftragNr } = await holePruefeinsatz(tx, einsatzId, person, jetzt);
    if ((auftrag.protokoll ?? "") !== bisher) {
      throw new Regelverstoss(
        "protokoll",
        "Jemand hat das Protokoll inzwischen geändert. Kopier deinen Text, lade die Seite neu und ergänze ihn dann.",
      );
    }
    await tx.auftrag.update({ where: { auftragNr }, data: { protokoll } });
  });
}

/** R8: Aus dem Defekt wird sofort ein offener Reparaturauftrag. Die Kosten schätzt danach das Büro. */
export function meldeDefekt(
  db: Datenbank,
  einsatzId: number,
  person: Person,
  beschreibung: string,
  jetzt = new Date(),
) {
  return db.$transaction(async (tx) => {
    const { auftrag, auftragNr } = await holePruefeinsatz(tx, einsatzId, person, jetzt);
    await tx.auftrag.create({
      data: {
        auftragsart: "Reparatur",
        beschreibung,
        eingegangenAm: heutigerTag(jetzt),
        kundenNr: auftrag.kundenNr,
        vertragNr: auftrag.vertragNr,
        ausPruefungNr: auftragNr,
      },
    });
  });
}

/**
 * Was beim letzten Mal gemacht wurde, je Prüfung des Auftrags. Wurden Notlicht und Stromkasten
 * zuletzt zusammen geprüft, erscheint das Protokoll nur einmal. Enthält keine Preise.
 */
export async function letzteProtokolle(db: Datenbank, auftragNr: number) {
  const auftrag = await db.auftrag.findUniqueOrThrow({ where: { auftragNr } });
  if (!istPruefauftrag(auftrag) || !auftrag.vertragNr) return [];
  const fruehere = await db.auftrag.findMany({
    where: {
      vertragNr: auftrag.vertragNr,
      auftragNr: { not: auftragNr },
      status: "erledigt",
      protokoll: { not: null },
    },
    select: {
      auftragNr: true,
      protokoll: true,
      prueftNotlicht: true,
      prueftStromkasten: true,
      einsaetze: { select: { datum: true }, orderBy: { datum: "desc" } },
      reparaturen: { select: { beschreibung: true }, orderBy: { auftragNr: "asc" } },
    },
  });
  fruehere.sort(
    (a, b) =>
      (b.einsaetze[0]?.datum.getTime() ?? 0) - (a.einsaetze[0]?.datum.getTime() ?? 0) ||
      b.auftragNr - a.auftragNr,
  );
  const treffer = new Map<(typeof fruehere)[number], string[]>();
  for (const { name, auftragsfeld } of PRUEFUNGEN) {
    const letzter = auftrag[auftragsfeld] && fruehere.find((f) => f[auftragsfeld]);
    if (letzter) treffer.set(letzter, [...(treffer.get(letzter) ?? []), name]);
  }
  return [...treffer].map(([{ protokoll, einsaetze, reparaturen }, namen]) => ({
    umfang: namen.join(" und "),
    datum: einsaetze[0]?.datum ?? null,
    protokoll: protokoll ?? "",
    defekte: reparaturen.map(({ beschreibung }) => beschreibung),
  }));
}
