import type { Qualifikation } from "./auswahl";

// Reine Rechenregeln für Einsätze, ohne Datenbank.

export type Zeitangabe = { datum: Date; beginn: string; stunden: number };
type Spanne = { von: number; bis: number };

/** Beginn und Ende in Minuten seit 1970. Einsätze über Mitternacht enden am Folgetag. */
export function spanne({ datum, beginn, stunden }: Zeitangabe): Spanne {
  const [stunde, minute] = beginn.split(":").map(Number);
  const von = datum.getTime() / 60_000 + stunde * 60 + minute;
  return { von, bis: von + stunden * 60 };
}

export const beginnZeitpunkt = (einsatz: Zeitangabe) =>
  new Date(spanne(einsatz).von * 60_000);

/** Uhrzeiten von bis, z. B. „08:00–10:30“. */
export function formatUhrzeit(einsatz: Zeitangabe): string {
  const ende = new Date(spanne(einsatz).bis * 60_000);
  return `${einsatz.beginn}–${ende.toISOString().slice(11, 16)}`;
}

/** Wer direkt nach einem Einsatz den nächsten beginnt, ist nicht doppelt belegt. */
export function ueberschneiden(a: Zeitangabe, b: Zeitangabe): boolean {
  const [erste, zweite] = [spanne(a), spanne(b)];
  return erste.von < zweite.bis && zweite.von < erste.bis;
}

/**
 * BR1: Sucht unter den Einsätzen eines Auftrags einen Lehrling, der zeitweise allein wäre.
 * Gesellen und Meister dürfen sich abwechseln, solange keine Lücke entsteht.
 */
export function findeLehrlingAllein<
  T extends Zeitangabe & { mitarbeiter: { qualifikation: Qualifikation | null } },
>(einsaetze: T[]): T | undefined {
  const begleitung = einsaetze
    .filter(({ mitarbeiter }) =>
      ["Geselle", "Meister"].includes(mitarbeiter.qualifikation ?? ""),
    )
    .map(spanne)
    .sort((a, b) => a.von - b.von);

  return einsaetze
    .filter(({ mitarbeiter }) => mitarbeiter.qualifikation === "Lehrling")
    .find((einsatz) => {
      const { von, bis } = spanne(einsatz);
      let begleitetBis = von;
      for (const person of begleitung) {
        if (person.von <= begleitetBis) {
          begleitetBis = Math.max(begleitetBis, person.bis);
        }
      }
      return begleitetBis < bis;
    });
}
