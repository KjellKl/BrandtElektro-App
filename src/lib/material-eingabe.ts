import { z } from "zod";
import { dezimalzahl, pflichttext } from "./eingabe";

const PREIS = "Bitte einen Preis angeben, z. B. 12,50.";
const BESTAND = "Bitte eine Zahl mit höchstens zwei Nachkommastellen angeben.";
const MENGE = "Bitte eine Menge angeben, z. B. 3 oder 2,5.";

export const materialdaten = z.object({
  bezeichnung: pflichttext("Bitte die Bezeichnung angeben.", 200),
  einheit: pflichttext("Bitte die Einheit angeben, z. B. Stück oder m.", 20),
  einkaufspreis: dezimalzahl(PREIS)
    .pipe(z.number().nonnegative(PREIS))
    .transform((euro) => Math.round(euro * 100)),
  lagerbestand: dezimalzahl(BESTAND),
});

export type MaterialEingabe = z.output<typeof materialdaten>;

const menge = dezimalzahl(MENGE).pipe(z.number().positive(MENGE));

export const mengendaten = z.object({ menge });

export const verbrauchsdaten = z.object({
  materialNr: z.coerce
    .number("Bitte ein Material auswählen.")
    .int("Bitte ein Material auswählen.")
    .positive("Bitte ein Material auswählen."),
  menge,
});

export type VerbrauchEingabe = z.output<typeof verbrauchsdaten>;
