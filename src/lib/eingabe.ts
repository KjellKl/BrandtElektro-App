import { z } from "zod";

// Bausteine, die alle Formulare zum Prüfen ihrer Eingaben nutzen.

export type Feldfehler = Record<string, string>;
export type Formularstand = { fehler: Feldfehler; meldung?: string };

export const tag = (meldung: string) =>
  z.iso.date(meldung).transform((text) => new Date(`${text}T00:00:00Z`));

export const pflichttext = (meldung: string, max: number) =>
  z
    .string(meldung)
    .trim()
    .min(1, meldung)
    .max(max, `Bitte höchstens ${max} Zeichen eingeben.`);

/** Je Feld die erste Meldung. */
export function sammleFehler(...ergebnisse: { error?: z.ZodError }[]) {
  const fehler: Feldfehler = {};
  for (const { error } of ergebnisse) {
    for (const problem of error?.issues ?? []) {
      fehler[String(problem.path[0])] ??= problem.message;
    }
  }
  return fehler;
}

/** Verstoß gegen eine fachliche Regel. Die Meldung erscheint direkt am genannten Feld. */
export class Regelverstoss extends Error {
  constructor(
    readonly feld: string,
    meldung: string,
  ) {
    super(meldung);
  }
}
