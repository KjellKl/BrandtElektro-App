import { z } from "zod";
import { dezimalzahl, tag } from "./eingabe";

const DAUER = "Bitte eine Dauer in Viertelstunden angeben, z. B. 2,5.";

const stunden = dezimalzahl(DAUER).pipe(
  z
    .number(DAUER)
    .positive(DAUER)
    .max(24, "Ein Einsatz dauert höchstens 24 Stunden.")
    .multipleOf(0.25, DAUER),
);

const beginn = z
  .string("Bitte die Uhrzeit angeben.")
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Bitte die Uhrzeit angeben.");

export const stundendaten = z.object({ beginn, stunden });

export type StundenEingabe = z.output<typeof stundendaten>;

export const einsatzdaten = z.object({
  datum: tag("Bitte den Tag angeben."),
  beginn,
  stunden,
  team: z
    .array(z.coerce.number().int().positive())
    .min(1, "Bitte mindestens eine Person auswählen.")
    .transform((nummern) => [...new Set(nummern)]),
});

export type EinsatzEingabe = z.output<typeof einsatzdaten>;
