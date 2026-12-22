import { z } from "zod";
import { AUFTRAGSARTEN, KUNDENTYPEN } from "./auswahl";

const tag = (meldung: string) =>
  z.iso.date(meldung).transform((text) => new Date(`${text}T00:00:00Z`));

const pflichttext = (meldung: string, max: number) =>
  z
    .string(meldung)
    .trim()
    .min(1, meldung)
    .max(max, `Bitte höchstens ${max} Zeichen eingeben.`);

const auftragFelder = z.object({
  auftragsart: z.enum(AUFTRAGSARTEN, "Bitte eine Auftragsart wählen."),
  beschreibung: pflichttext("Bitte kurz beschreiben, was zu tun ist.", 2000),
  eingegangenAm: tag("Bitte das Eingangsdatum angeben."),
  faelligAm: z.preprocess(
    (wert) => (wert === "" || wert === undefined ? null : wert),
    tag("Bitte ein gültiges Datum angeben.").nullable(),
  ),
});

const bestehenderKunde = z.object({
  kundeModus: z.literal("bestehend"),
  kundenNr: z.coerce
    .number("Bitte einen Kunden auswählen.")
    .int("Bitte einen Kunden auswählen.")
    .positive("Bitte einen Kunden auswählen."),
});

const neuerKunde = z.object({
  kundeModus: z.literal("neu"),
  name: pflichttext("Bitte den Namen des Kunden angeben.", 200),
  adresse: pflichttext("Bitte die Adresse angeben.", 300),
  kundentyp: z.enum(KUNDENTYPEN, "Bitte Privat oder Firma wählen."),
  stammkunde: z.preprocess((wert) => wert === "on", z.boolean()),
  kundeSeit: tag("Bitte angeben, seit wann die Person Kunde ist."),
});

const kundeFelder = z.discriminatedUnion("kundeModus", [
  bestehenderKunde,
  neuerKunde,
]);

export type AuftragEingabe = {
  auftrag: z.output<typeof auftragFelder>;
  kunde: z.output<typeof kundeFelder>;
};

export type Feldfehler = Record<string, string>;

export type Pruefergebnis =
  | { ok: true; eingabe: AuftragEingabe }
  | { ok: false; fehler: Feldfehler };

/** Prüft das Auftragsformular und liefert alle Fehler auf einmal, je Feld einen. */
export function pruefeAuftrag(formular: Record<string, unknown>): Pruefergebnis {
  const auftrag = auftragFelder.safeParse(formular);
  const kunde = kundeFelder.safeParse(formular);

  const fehler: Feldfehler = {};
  for (const ergebnis of [kunde, auftrag]) {
    for (const problem of ergebnis.error?.issues ?? []) {
      fehler[String(problem.path[0])] ??= problem.message;
    }
  }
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
