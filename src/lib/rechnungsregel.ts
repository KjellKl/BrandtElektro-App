import type { Kundentyp, Qualifikation } from "./auswahl";
import { type Zeitangabe, spanne } from "./einsatzregeln";

// Rechengrundlage aus der SPEC.md: Stunden × Stundensatz + Material zum Einkaufspreis mit 30 % Aufschlag.
// Gerechnet wird in ganzen Cent und Hundertsteln der Menge, damit keine Rundungsfehler entstehen.

const MATERIALFAKTOR = 130; // Prozent vom Einkaufspreis
export const ZAHLUNGSZIEL_TAGE = 14; // BR5
const RABATTGRENZE = 500_000; // BR2, in Cent zum Einkaufspreis

export type Stundensaetze = Partial<Record<Qualifikation, number>>;

export type Position = {
  art: "Arbeit" | "Material";
  bezeichnung: string;
  menge: number;
  einheit: string;
  /** Stundensatz in Cent. Beim Material leer, der Aufschlag geht den Kunden nichts an. */
  einzelpreis: number | null;
  betrag: number;
};

type Einsatz = Zeitangabe & {
  mitarbeiter: { qualifikation: Qualifikation | null };
};
type Verbrauch = {
  materialNr: number;
  menge: number;
  einkaufspreis: number;
  material: { bezeichnung: string; einheit: string };
};
export type Leistung = { einsaetze: Einsatz[]; materialverbrauch: Verbrauch[] };

const hundertstel = (zahl: number) => Math.round(zahl * 100);

/** Arbeitszeit je Qualifikation und Material je Artikel. Jede Position ist auf ganze Cent gerundet. */
export function berechneRechnung(leistung: Leistung, saetze: Stundensaetze) {
  const stunden = new Map<Qualifikation, number>();
  for (const { mitarbeiter, stunden: dauer } of leistung.einsaetze) {
    // Eingeplant wird nur, wer eine Qualifikation hat.
    if (!mitarbeiter.qualifikation) throw new Error("Einsatz ohne Qualifikation");
    const bisher = stunden.get(mitarbeiter.qualifikation) ?? 0;
    stunden.set(mitarbeiter.qualifikation, bisher + hundertstel(dauer));
  }
  const material = new Map<number, Verbrauch["material"] & { menge: number; einkauf: number }>();
  for (const posten of leistung.materialverbrauch) {
    const menge = hundertstel(posten.menge);
    const bisher = material.get(posten.materialNr) ?? {
      ...posten.material,
      menge: 0,
      einkauf: 0,
    };
    bisher.menge += menge;
    bisher.einkauf += menge * posten.einkaufspreis;
    material.set(posten.materialNr, bisher);
  }

  const fehlendeSaetze: Qualifikation[] = [];
  const positionen: Position[] = [];
  for (const [qualifikation, menge] of stunden) {
    const satz = saetze[qualifikation];
    if (satz === undefined) {
      fehlendeSaetze.push(qualifikation);
      continue;
    }
    positionen.push({
      art: "Arbeit",
      bezeichnung: `Arbeitszeit ${qualifikation}`,
      menge: menge / 100,
      einheit: "Std.",
      einzelpreis: satz,
      betrag: Math.round((menge * satz) / 100),
    });
  }
  for (const { bezeichnung, einheit, menge, einkauf } of material.values()) {
    positionen.push({
      art: "Material",
      bezeichnung,
      menge: menge / 100,
      einheit,
      einzelpreis: null,
      betrag: Math.round((einkauf * MATERIALFAKTOR) / 10_000),
    });
  }
  return {
    positionen,
    fehlendeSaetze,
    betrag: positionen.reduce((summe, position) => summe + position.betrag, 0),
  };
}

/** Ob ein Einsatz am Wochenende oder teilweise zwischen 18 und 7 Uhr lag (Annahme in der SPEC.md). */
export function istNotdienstzeit(einsatz: Zeitangabe): boolean {
  const { von, bis } = spanne(einsatz);
  const mitternacht = einsatz.datum.getTime() / 60_000;
  return (
    [0, 6].includes(einsatz.datum.getUTCDay()) ||
    von < mitternacht + 7 * 60 ||
    bis > mitternacht + 18 * 60
  );
}

/** Ob BR2 greifen würde: Firmenkunde mit Material über 5.000 € zum Einkaufspreis. */
export function istRabattfall(kundentyp: Kundentyp, verbrauch: Verbrauch[]) {
  const einkauf = verbrauch.reduce(
    (summe, { menge, einkaufspreis }) => summe + hundertstel(menge) * einkaufspreis,
    0,
  );
  return kundentyp === "Firma" && einkauf > RABATTGRENZE * 100;
}
