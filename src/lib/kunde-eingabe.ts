import { z } from "zod";
import { KUNDENTYPEN } from "./auswahl";
import { pflichttext, tag } from "./eingabe";

export const kundendaten = z.object({
  name: pflichttext("Bitte den Namen des Kunden angeben.", 200),
  adresse: pflichttext("Bitte die Adresse angeben.", 300),
  kundentyp: z.enum(KUNDENTYPEN, "Bitte Privat oder Firma wählen."),
  stammkunde: z.preprocess((wert) => wert === "on", z.boolean()),
  kundeSeit: tag("Bitte angeben, seit wann die Person Kunde ist."),
});

export type KundeEingabe = z.output<typeof kundendaten>;
