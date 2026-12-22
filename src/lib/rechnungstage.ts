import { heute } from "./format";
import { ZAHLUNGSZIEL_TAGE } from "./rechnungsregel";
import { plusTage } from "./woche";

/** Der heutige Kalendertag in Deutschland, so wie Tage in der Datenbank stehen. */
export const heutigerTag = (jetzt = new Date()) => new Date(heute(jetzt));

/** Datum und Zahlungsziel (BR5) einer Rechnung, die jetzt entsteht. */
export function rechnungstage(jetzt = new Date()) {
  const rechnungsdatum = heutigerTag(jetzt);
  return { rechnungsdatum, faelligAm: plusTage(rechnungsdatum, ZAHLUNGSZIEL_TAGE) };
}
