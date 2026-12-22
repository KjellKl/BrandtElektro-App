import type { Rolle } from "./auswahl";

// Rollen und Rechte aus der SPEC.md. Den Plan sehen alle, Monteure nur ihre eigenen Einsätze.
const RECHTE = {
  auftraege: ["Inhaber", "Planung", "Buero"],
  ganzerPlan: ["Inhaber", "Planung", "Buero"],
  material: ["Inhaber", "Planung", "Buero"],
  planen: ["Inhaber", "Planung"],
  mitarbeiter: ["Inhaber"],
  unterschreiben: ["Inhaber"],
  // Rechnungen und Wartungsverträge. Ansehen darf sie, wer Aufträge sieht.
  abrechnen: ["Inhaber", "Buero"],
  zuschlagErlassen: ["Inhaber"],
  rabatt: ["Inhaber"],
  // Sehen, entnehmen und zurückgeben darf Werkzeug jeder.
  werkzeugPflegen: ["Inhaber", "Planung"],
} satisfies Record<string, Rolle[]>;

export type Recht = keyof typeof RECHTE;

export const darf = (rolle: Rolle, recht: Recht) =>
  (RECHTE[recht] as Rolle[]).includes(rolle);
