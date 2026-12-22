import { plusTage } from "./woche";

// BR5: 1. Mahnung nach 21, 2. Mahnung nach 35 Tagen, Anwalt nach 49 Tagen, gezählt ab Rechnungsdatum.

export const RECHNUNGSSTATUS = [
  "offen",
  "Mahnung1",
  "Mahnung2",
  "Anwalt",
  "bezahlt",
] as const;
export type Rechnungsstatus = (typeof RECHNUNGSSTATUS)[number];

const STATUSNAMEN: Partial<Record<Rechnungsstatus, string>> = {
  Mahnung1: "1. Mahnung",
  Mahnung2: "2. Mahnung",
};
/** Anzeigename, weil Namen in der Datenbank nicht mit einer Ziffer beginnen dürfen. */
export const rechnungsstatusname = (status: Rechnungsstatus) =>
  STATUSNAMEN[status] ?? status;

export type Zahlungsstand = {
  rechnungsdatum: Date;
  mahnung1Am: Date | null;
  mahnung2Am: Date | null;
  anwaltAm: Date | null;
  bezahltAm: Date | null;
};

const SCHRITTE = [
  { status: "Mahnung1", feld: "mahnung1Am", tage: 21 },
  { status: "Mahnung2", feld: "mahnung2Am", tage: 35 },
  { status: "Anwalt", feld: "anwaltAm", tage: 49 },
] as const;
export type Mahnschritt = (typeof SCHRITTE)[number]["status"];

/** Mindestabstand zum vorigen Schritt, damit der Kunde auch nach einer späten Mahnung Zeit hat. */
const ABSTAND = 14;
/** Zahlungsfrist auf der Mahnung in Tagen. */
export const MAHNFRIST = 7;

export const feldVon = (schritt: Mahnschritt) =>
  SCHRITTE.find(({ status }) => status === schritt)!.feld;

/** Erledigte Schritte in ihrer Reihenfolge, ohne die Zahlung. */
export const bisherigeSchritte = (stand: Zahlungsstand) =>
  SCHRITTE.flatMap(({ status, feld }) => {
    const am = stand[feld];
    return am ? [{ status, am }] : [];
  });

/** Der Status folgt immer aus den Daten der Schritte. */
export const statusAus = (stand: Zahlungsstand): Rechnungsstatus =>
  stand.bezahltAm ? "bezahlt" : (bisherigeSchritte(stand).at(-1)?.status ?? "offen");

/** Der nächste Schritt und ab wann er dran ist. null, wenn bezahlt ist oder der Anwalt übernommen hat. */
export function naechsterSchritt(stand: Zahlungsstand) {
  if (stand.bezahltAm) return null;
  const index = SCHRITTE.findIndex(({ feld }) => !stand[feld]);
  if (index === -1) return null;
  const { status, tage } = SCHRITTE[index];
  const regulaer = plusTage(stand.rechnungsdatum, tage);
  const voriger = index > 0 ? stand[SCHRITTE[index - 1].feld] : null;
  const fruehestens = voriger ? plusTage(voriger, ABSTAND) : regulaer;
  return { schritt: status, faelligAb: fruehestens > regulaer ? fruehestens : regulaer };
}

export function istFaellig(stand: Zahlungsstand, heutigerTag: Date) {
  const naechster = naechsterSchritt(stand);
  return naechster !== null && naechster.faelligAb <= heutigerTag;
}
