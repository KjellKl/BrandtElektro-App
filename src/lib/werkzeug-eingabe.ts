import { z } from "zod";
import { pflichttext } from "./eingabe";

const bezeichnung = pflichttext("Bitte die Bezeichnung angeben, z. B. Bohrhammer 1.", 200);
const PERSON = "Bitte angeben, wo das Werkzeug ist.";

export const neuesWerkzeug = z.object({ bezeichnung });

export const werkzeugdaten = z.object({
  bezeichnung,
  // Leer heißt Werkstatt.
  mitarbeiterNr: z.union(
    [z.literal("").transform(() => null), z.coerce.number().int().positive()],
    PERSON,
  ),
});

export type WerkzeugEingabe = z.output<typeof werkzeugdaten>;
