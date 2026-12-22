import type { Status } from "./auswahl";

// BR4: Ab 1.500 € braucht ein Auftrag vor Arbeitsbeginn ein Angebot mit beiden Unterschriften.

export const ANGEBOTSGRENZE = 150_000; // in Cent

type Kosten = {
  geschaetzteKosten: number | null;
  angebot: {
    betrag: number;
    unterschriebenKunde: boolean;
    unterschriebenInhaber: boolean;
  } | null;
};

export type Freigabe =
  | "frei"
  | "schaetzung"
  | "angebot"
  | "kunde"
  | "inhaber"
  | "beide";

/** Was zur Freigabe noch fehlt. Es zählt der höhere Betrag aus Schätzung und Angebot. */
export function pruefeFreigabe({ geschaetzteKosten, angebot }: Kosten): Freigabe {
  if (geschaetzteKosten === null && !angebot) return "schaetzung";
  const kosten = Math.max(geschaetzteKosten ?? 0, angebot?.betrag ?? 0);
  if (kosten < ANGEBOTSGRENZE) return "frei";
  if (!angebot) return "angebot";
  if (angebot.unterschriebenKunde && angebot.unterschriebenInhaber) return "frei";
  if (angebot.unterschriebenKunde) return "inhaber";
  if (angebot.unterschriebenInhaber) return "kunde";
  return "beide";
}

export const FREIGABETEXTE: Record<Exclude<Freigabe, "frei">, string> = {
  schaetzung: "Die Kosten sind noch nicht geschätzt",
  angebot: "Das Angebot fehlt",
  kunde: "Die Unterschrift vom Kunden fehlt",
  inhaber: "Die Unterschrift vom Inhaber fehlt",
  beide: "Beide Unterschriften fehlen",
};

/**
 * Ob die Arbeit ruhen muss. Eine fehlende Schätzung sperrt hier nicht:
 * Das betrifft nur Aufträge, die eingeplant wurden, bevor es das Feld gab.
 */
export function istGesperrt(kosten: Kosten): boolean {
  return !["frei", "schaetzung"].includes(pruefeFreigabe(kosten));
}

/** Nach „erledigt“ ändert sich am Angebot nichts mehr. */
export const istAngebotOffen = (status: Status) =>
  status === "offen" || status === "eingeplant";
