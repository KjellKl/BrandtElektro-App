import { plusTage } from "./woche";

// R9: Je Vertragsjahr eine Rechnung über die Jahrespauschale, fällig zu Beginn des Jahres.
// Ein Vertragsjahr wird überall durch seinen ersten Tag benannt.

export type Vertragszeit = {
  beginn: Date;
  /** Ab diesem Tag beginnt kein neues Vertragsjahr mehr. */
  ende: Date | null;
  /** Frühere Vertragsjahre sind schon vor der App abgerechnet worden. */
  abrechnungAb: Date;
};

/**
 * Erster Tag des Vertragsjahrs, 0 ist das erste. Gerechnet wird immer vom Beginn aus:
 * Der 29. Februar wird so in normalen Jahren zum 1. März und im Schaltjahr wieder zum 29.
 */
const jahresbeginn = (beginn: Date, jahr: number) =>
  new Date(
    Date.UTC(beginn.getUTCFullYear() + jahr, beginn.getUTCMonth(), beginn.getUTCDate()),
  );

/** Alle Vertragsjahre, die bis zu diesem Tag begonnen haben. */
function begonneneJahre({ beginn, ende }: Pick<Vertragszeit, "beginn" | "ende">, bis: Date) {
  const jahre: Date[] = [];
  for (let jahr = 0; ; jahr++) {
    const start = jahresbeginn(beginn, jahr);
    if (start > bis || (ende && start >= ende)) return jahre;
    jahre.push(start);
  }
}

const folgejahr = (beginn: Date, jahr: Date) =>
  jahresbeginn(beginn, jahr.getUTCFullYear() - beginn.getUTCFullYear() + 1);

export const letzterTag = (beginn: Date, jahr: Date) =>
  plusTage(folgejahr(beginn, jahr), -1);

/** Ab welchem Vertragsjahr die App abrechnet, wenn der Vertrag heute eingetragen wird. */
export function ersteAbrechnung(beginn: Date, laufendesBezahlt: boolean, heute: Date) {
  const laufendes = begonneneJahre({ beginn, ende: null }, heute).at(-1);
  if (!laufendes) return beginn;
  return laufendesBezahlt ? folgejahr(beginn, laufendes) : laufendes;
}

/** Begonnene Vertragsjahre ohne Rechnung, das älteste zuerst. */
export function offeneJahre(vertrag: Vertragszeit, abgerechnet: Date[], heute: Date) {
  const erledigt = new Set(abgerechnet.map((jahr) => jahr.getTime()));
  return begonneneJahre(vertrag, heute).filter(
    (jahr) => jahr >= vertrag.abrechnungAb && !erledigt.has(jahr.getTime()),
  );
}

/** Ab wann die nächste Rechnung ansteht. null, wenn der Vertrag vorher endet. */
export function naechsteAbrechnung(vertrag: Vertragszeit, abgerechnet: Date[], heute: Date) {
  const [offen] = offeneJahre(vertrag, abgerechnet, heute);
  if (offen) return offen;
  const laufendes = begonneneJahre({ ...vertrag, ende: null }, heute).at(-1);
  const kommendes = laufendes ? folgejahr(vertrag.beginn, laufendes) : vertrag.beginn;
  const naechstes = kommendes > vertrag.abrechnungAb ? kommendes : vertrag.abrechnungAb;
  return vertrag.ende && naechstes >= vertrag.ende ? null : naechstes;
}

export const vertragsstand = ({ beginn, ende }: Vertragszeit, heute: Date) =>
  ende && ende <= heute ? "beendet" : beginn > heute ? "beginnt noch" : "läuft";
