import { type Zeitangabe, spanne } from "./einsatzregeln";
import { plusTage } from "./woche";

// BR3: Notdienst ist täglich von 18 bis 7 Uhr sowie ganztägig am Wochenende und an Feiertagen.
// Alles rechnet in Minuten seit 1970, wie spanne().

const TAG = 24 * 60;
const MORGENS = 7 * 60;
const ABENDS = 18 * 60;

/** Ostersonntag nach der Gaußschen Osterformel in der Fassung von Butcher. */
function ostersonntag(jahr: number): Date {
  const a = jahr % 19;
  const b = Math.floor(jahr / 100);
  const c = jahr % 100;
  const g = Math.floor((8 * b + 13) / 25);
  const h = (19 * a + b - Math.floor(b / 4) - g + 15) % 30;
  const l = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - h - (c % 4)) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const n = h + l - 7 * m + 114;
  return new Date(Date.UTC(jahr, Math.floor(n / 31) - 1, (n % 31) + 1));
}

/** Die zehn gesetzlichen Feiertage in Berlin. Oster- und Pfingstsonntag sind ohnehin Sonntage. */
export function feiertageBerlin(jahr: number): Date[] {
  const fest = (monat: number, tag: number) => new Date(Date.UTC(jahr, monat - 1, tag));
  const ostern = ostersonntag(jahr);
  return [
    fest(1, 1), // Neujahr
    fest(3, 8), // Frauentag
    plusTage(ostern, -2), // Karfreitag
    plusTage(ostern, 1), // Ostermontag
    fest(5, 1), // Tag der Arbeit
    plusTage(ostern, 39), // Christi Himmelfahrt
    plusTage(ostern, 50), // Pfingstmontag
    fest(10, 3), // Tag der Deutschen Einheit
    fest(12, 25),
    fest(12, 26),
  ];
}

const istFrei = (tag: Date) =>
  [0, 6].includes(tag.getUTCDay()) ||
  feiertageBerlin(tag.getUTCFullYear()).some((feiertag) => +feiertag === +tag);

/** Wie viele Minuten eines Einsatzes im Notdienst liegen, auch über Mitternacht hinweg. */
export function notdienstMinuten(einsatz: Zeitangabe): number {
  const { von, bis } = spanne(einsatz);
  const ueberlappung = (start: number, ende: number) =>
    Math.max(0, Math.min(bis, ende) - Math.max(von, start));
  let minuten = 0;
  for (let tag = einsatz.datum; tag.getTime() / 60_000 < bis; tag = plusTage(tag, 1)) {
    const start = tag.getTime() / 60_000;
    minuten += istFrei(tag)
      ? ueberlappung(start, start + TAG)
      : ueberlappung(start, start + MORGENS) + ueberlappung(start + ABENDS, start + TAG);
  }
  return minuten;
}

export type Anfahrt<T> = {
  einsaetze: T[];
  /** Ob mindestens ein Teil der Arbeit im Notdienst lag. */
  notdienst: boolean;
  /** Gilt nur, wenn der Inhaber für alle Beteiligten mit Notdienst erlassen hat. */
  erlassen: boolean;
};

/** Fasst die Einsätze eines Auftrags zu Anfahrten zusammen: Wer sich vor Ort überschneidet, kam gemeinsam. */
export function nachAnfahrten<T extends Zeitangabe & { zuschlagErlassen: boolean }>(
  einsaetze: T[],
): Anfahrt<T>[] {
  const gruppen: { bis: number; einsaetze: T[] }[] = [];
  const sortiert = [...einsaetze].sort((a, b) => spanne(a).von - spanne(b).von);
  for (const einsatz of sortiert) {
    const { von, bis } = spanne(einsatz);
    const letzte = gruppen.at(-1);
    if (letzte && von < letzte.bis) {
      letzte.einsaetze.push(einsatz);
      letzte.bis = Math.max(letzte.bis, bis);
    } else {
      gruppen.push({ bis, einsaetze: [einsatz] });
    }
  }
  return gruppen.map((gruppe) => {
    const betroffen = gruppe.einsaetze.filter((e) => notdienstMinuten(e) > 0);
    return {
      einsaetze: gruppe.einsaetze,
      notdienst: betroffen.length > 0,
      erlassen: betroffen.length > 0 && betroffen.every((e) => e.zuschlagErlassen),
    };
  });
}
