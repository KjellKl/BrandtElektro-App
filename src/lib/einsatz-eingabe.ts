import { z } from "zod";
import { tag } from "./eingabe";

const DAUER = "Bitte eine Dauer in Viertelstunden angeben, z. B. 2,5.";

export const einsatzdaten = z.object({
  datum: tag("Bitte den Tag angeben."),
  beginn: z
    .string("Bitte die Uhrzeit angeben.")
    .regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Bitte die Uhrzeit angeben."),
  stunden: z
    .string(DAUER)
    .trim()
    .min(1, DAUER)
    .transform((text) => Number(text.replace(",", ".")))
    .pipe(
      z
        .number(DAUER)
        .positive(DAUER)
        .max(24, "Ein Einsatz dauert höchstens 24 Stunden.")
        .multipleOf(0.25, DAUER),
    ),
  team: z
    .array(z.coerce.number().int().positive())
    .min(1, "Bitte mindestens eine Person auswählen.")
    .transform((nummern) => [...new Set(nummern)]),
});

export type EinsatzEingabe = z.output<typeof einsatzdaten>;
