"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import type { Formularstand } from "@/lib/eingabe";
import { erstelleRechnung, setzeErlass } from "@/lib/rechnungen";
import { speichere } from "@/lib/speichern";

export async function rechneAb(
  auftragNr: number,
  gesehenerBetrag: number,
): Promise<Formularstand> {
  const ergebnis = await speichere("abrechnen", () =>
    erstelleRechnung(db, auftragNr, gesehenerBetrag),
  );
  if (!ergebnis.ok) return ergebnis.stand;
  // Dieselbe Seite zeigt danach die fertige Rechnung statt der Vorschau.
  revalidatePath("/", "layout");
  return { fehler: {}, erfolg: "Rechnung erstellt" };
}

export async function erlasseZuschlag(
  einsatzId: number,
  erlassen: boolean,
): Promise<Formularstand> {
  const ergebnis = await speichere("zuschlagErlassen", () =>
    setzeErlass(db, einsatzId, erlassen),
  );
  if (!ergebnis.ok) return ergebnis.stand;
  revalidatePath("/", "layout");
  return { fehler: {}, erfolg: "Gespeichert" };
}
