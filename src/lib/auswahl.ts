// Feste Auswahlwerte aus der SPEC.md. Ohne Datenbank-Import, damit auch Formulare sie nutzen können.

export const KUNDENTYPEN = ["Privat", "Firma"] as const;
export type Kundentyp = (typeof KUNDENTYPEN)[number];

export const AUFTRAGSARTEN = [
  "Installation",
  "Reparatur",
  "Notdienst",
  "Wartung",
] as const;
export type Auftragsart = (typeof AUFTRAGSARTEN)[number];

export const STATUSWERTE = [
  "offen",
  "eingeplant",
  "erledigt",
  "abgerechnet",
] as const;
export type Status = (typeof STATUSWERTE)[number];

/** Gibt den Wert zurück, wenn er in der Liste vorkommt, sonst undefined. */
export function ausListe<T extends string>(
  liste: readonly T[],
  wert: unknown,
): T | undefined {
  return liste.find((eintrag) => eintrag === wert);
}
