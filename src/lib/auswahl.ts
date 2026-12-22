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

export const QUALIFIKATIONEN = ["Lehrling", "Geselle", "Meister"] as const;
export type Qualifikation = (typeof QUALIFIKATIONEN)[number];

export const ROLLEN = ["Inhaber", "Planung", "Buero", "Monteur"] as const;
export type Rolle = (typeof ROLLEN)[number];

export const STANDORTE = ["Werkstatt", "Bus"] as const;
export type Standort = (typeof STANDORTE)[number];

/** Anzeigename, weil „Büro“ in der Datenbank ohne Umlaut steht. */
export const rollenname = (rolle: Rolle) =>
  rolle === "Buero" ? "Büro" : rolle;

/** Gibt den Wert zurück, wenn er in der Liste vorkommt, sonst undefined. */
export function ausListe<T extends string>(
  liste: readonly T[],
  wert: unknown,
): T | undefined {
  return liste.find((eintrag) => eintrag === wert);
}
