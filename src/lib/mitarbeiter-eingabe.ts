import { z } from "zod";
import { QUALIFIKATIONEN, ROLLEN } from "./auswahl";
import { pflichttext } from "./eingabe";

export const mitarbeiterdaten = z
  .object({
    name: pflichttext("Bitte den Namen angeben.", 200),
    rolle: z.enum(ROLLEN, "Bitte eine Rolle wählen."),
    qualifikation: z.preprocess(
      (wert) => (wert === "" ? null : wert),
      z.enum(QUALIFIKATIONEN, "Bitte eine Qualifikation wählen.").nullable(),
    ),
  })
  .refine(({ rolle, qualifikation }) => rolle !== "Monteur" || qualifikation, {
    path: ["qualifikation"],
    message: "Monteure brauchen eine Qualifikation.",
  });

export type MitarbeiterEingabe = z.output<typeof mitarbeiterdaten>;
