import { z } from "zod";
import { AUFTRAGSARTEN } from "./auswahl";
import { eurobetrag, type Feldfehler, pflichttext, sammleFehler, tag } from "./eingabe";
import { kundendaten } from "./kunde-eingabe";

const leerIstNull = (wert: unknown) =>
  wert === "" || wert === undefined ? null : wert;

const auftragFelder = z.object({
  auftragsart: z.enum(AUFTRAGSARTEN, "Bitte eine Auftragsart wählen."),
  beschreibung: pflichttext("Bitte kurz beschreiben, was zu tun ist.", 2000),
  eingegangenAm: tag("Bitte das Eingangsdatum angeben."),
  faelligAm: z.preprocess(
    leerIstNull,
    tag("Bitte ein gültiges Datum angeben.").nullable(),
  ),
  geschaetzteKosten: z.preprocess(
    leerIstNull,
    eurobetrag("Bitte einen Betrag angeben, z. B. 850 oder 1200,50.").nullable(),
  ),
});

const bestehenderKunde = z.object({
  kundeModus: z.literal("bestehend"),
  kundenNr: z.coerce
    .number("Bitte einen Kunden auswählen.")
    .int("Bitte einen Kunden auswählen.")
    .positive("Bitte einen Kunden auswählen."),
});

const kundeFelder = z.discriminatedUnion("kundeModus", [
  bestehenderKunde,
  kundendaten.extend({ kundeModus: z.literal("neu") }),
]);

export type AuftragEingabe = {
  auftrag: z.output<typeof auftragFelder>;
  kunde: z.output<typeof kundeFelder>;
};

export type Pruefergebnis =
  | { ok: true; eingabe: AuftragEingabe }
  | { ok: false; fehler: Feldfehler };

/** Prüft das Auftragsformular und liefert alle Fehler auf einmal, je Feld einen. */
export function pruefeAuftrag(formular: Record<string, unknown>): Pruefergebnis {
  const auftrag = auftragFelder.safeParse(formular);
  const kunde = kundeFelder.safeParse(formular);

  const fehler = sammleFehler(kunde, auftrag);
  if (
    auftrag.success &&
    auftrag.data.faelligAm &&
    auftrag.data.faelligAm < auftrag.data.eingegangenAm
  ) {
    fehler.faelligAm = "Die Fälligkeit liegt vor dem Eingang.";
  }

  if (!auftrag.success || !kunde.success || Object.keys(fehler).length > 0) {
    return { ok: false, fehler };
  }
  return { ok: true, eingabe: { auftrag: auftrag.data, kunde: kunde.data } };
}
