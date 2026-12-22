import type { Kundentyp, Qualifikation } from "./auswahl";
import type { Zeitangabe } from "./einsatzregeln";
import { nachAnfahrten, notdienstMinuten } from "./notdienst";

// Rechengrundlage aus der SPEC.md: Stunden × Stundensatz + Material zum Einkaufspreis mit 30 % Aufschlag.
// Gerechnet wird in ganzen Cent und Hundertsteln der Menge, damit keine Rundungsfehler entstehen.

const MATERIALFAKTOR = 130; // Prozent vom Einkaufspreis
const NOTDIENSTFAKTOR = 1.5; // BR3
const ANFAHRTSPAUSCHALE = 8_000; // BR3, in Cent
export const ZAHLUNGSZIEL_TAGE = 14; // BR5
const RABATTGRENZE = 500_000; // BR2, in Cent zum Einkaufspreis

export type Stundensaetze = Partial<Record<Qualifikation, number>>;

export type Position = {
  art: "Arbeit" | "Anfahrt" | "Material";
  bezeichnung: string;
  menge: number;
  einheit: string;
  /** Stundensatz oder Pauschale in Cent. Beim Material leer, der Aufschlag geht den Kunden nichts an. */
  einzelpreis: number | null;
  betrag: number;
};

type Einsatz = Zeitangabe & {
  zuschlagErlassen: boolean;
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

/** Arbeitszeit je Qualifikation, Zuschlag nach BR3 und Material je Artikel. Jede Position ist auf ganze Cent gerundet. */
export function berechneRechnung(leistung: Leistung, saetze: Stundensaetze) {
  const arbeit = new Map<Qualifikation, { menge: number; notdienst: number }>();
  let anfahrten = 0;
  for (const anfahrt of nachAnfahrten(leistung.einsaetze)) {
    const zuschlag = anfahrt.notdienst && !anfahrt.erlassen;
    if (zuschlag) anfahrten += 1;
    for (const einsatz of anfahrt.einsaetze) {
      const { qualifikation } = einsatz.mitarbeiter;
      // Eingeplant wird nur, wer eine Qualifikation hat.
      if (!qualifikation) throw new Error("Einsatz ohne Qualifikation");
      const bisher = arbeit.get(qualifikation) ?? { menge: 0, notdienst: 0 };
      bisher.menge += hundertstel(einsatz.stunden);
      if (zuschlag) bisher.notdienst += hundertstel(notdienstMinuten(einsatz) / 60);
      arbeit.set(qualifikation, bisher);
    }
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
  for (const [qualifikation, { menge, notdienst }] of arbeit) {
    const satz = saetze[qualifikation];
    if (satz === undefined) {
      fehlendeSaetze.push(qualifikation);
      continue;
    }
    const zeile = (bezeichnung: string, menge: number, einzelpreis: number) => {
      if (menge === 0) return;
      positionen.push({
        art: "Arbeit",
        bezeichnung,
        menge: menge / 100,
        einheit: "Std.",
        einzelpreis,
        betrag: Math.round((menge * einzelpreis) / 100),
      });
    };
    zeile(`Arbeitszeit ${qualifikation}`, menge - notdienst, satz);
    // Der erhöhte Satz ist auf ganze Cent gerundet, damit sich die Zeile nachrechnen lässt.
    zeile(
      `Arbeitszeit ${qualifikation}, Notdienst`,
      notdienst,
      Math.round(satz * NOTDIENSTFAKTOR),
    );
  }
  if (anfahrten > 0) {
    positionen.push({
      art: "Anfahrt",
      bezeichnung: "Anfahrtspauschale Notdienst",
      menge: anfahrten,
      einheit: "×",
      einzelpreis: ANFAHRTSPAUSCHALE,
      betrag: anfahrten * ANFAHRTSPAUSCHALE,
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

/** Ob BR2 greifen würde: Firmenkunde mit Material über 5.000 € zum Einkaufspreis. */
export function istRabattfall(kundentyp: Kundentyp, verbrauch: Verbrauch[]) {
  const einkauf = verbrauch.reduce(
    (summe, { menge, einkaufspreis }) => summe + hundertstel(menge) * einkaufspreis,
    0,
  );
  return kundentyp === "Firma" && einkauf > RABATTGRENZE * 100;
}
