"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { type Formularstand, sammleFehler } from "@/lib/eingabe";
import { speichere, speichereAls } from "@/lib/speichern";
import * as werkzeug from "@/lib/werkzeug";
import { neuesWerkzeug, werkzeugdaten } from "@/lib/werkzeug-eingabe";

/** Entnehmen, übernehmen und zurückgeben darf jeder für sich selbst. */
async function bewege(
  arbeit: (mitarbeiterNr: number) => Promise<void>,
): Promise<Formularstand> {
  const ergebnis = await speichereAls(({ mitarbeiterNr }) => arbeit(mitarbeiterNr));
  // Auch wenn jemand schneller war: Die Liste zeigt danach, wer das Werkzeug jetzt hat.
  if (ergebnis.ok || ergebnis.stand.fehler.werkzeug) revalidatePath("/", "layout");
  return ergebnis.ok ? { fehler: {} } : ergebnis.stand;
}

export async function nimmWerkzeug(werkzeugNr: number, bisher: number | null) {
  return bewege((person) => werkzeug.nimmWerkzeug(db, werkzeugNr, person, bisher));
}

export async function gibWerkzeugZurueck(werkzeugNr: number) {
  return bewege((person) => werkzeug.gibWerkzeugZurueck(db, werkzeugNr, person));
}

/** Speichert das Werkzeugformular. Ohne bisher entsteht ein neues Werkzeug. */
export async function speichereWerkzeug(
  bisher: { werkzeugNr: number; mitarbeiterNr: number | null } | null,
  _vorher: Formularstand,
  formular: FormData,
): Promise<Formularstand> {
  const eingaben = Object.fromEntries(formular);
  let arbeit: () => Promise<unknown>;
  if (bisher) {
    const geprueft = werkzeugdaten.safeParse(eingaben);
    if (!geprueft.success) return { fehler: sammleFehler(geprueft) };
    arbeit = () =>
      werkzeug.aendereWerkzeug(db, bisher.werkzeugNr, bisher.mitarbeiterNr, geprueft.data);
  } else {
    const geprueft = neuesWerkzeug.safeParse(eingaben);
    if (!geprueft.success) return { fehler: sammleFehler(geprueft) };
    arbeit = () => werkzeug.legeWerkzeugAn(db, geprueft.data);
  }
  const ergebnis = await speichere("werkzeugPflegen", arbeit);
  if (!ergebnis.ok) return ergebnis.stand;
  revalidatePath("/", "layout");
  redirect("/werkzeug");
}

export async function entferneWerkzeug(werkzeugNr: number): Promise<Formularstand> {
  const ergebnis = await speichere("werkzeugPflegen", () =>
    werkzeug.entferneWerkzeug(db, werkzeugNr),
  );
  if (!ergebnis.ok) return ergebnis.stand;
  revalidatePath("/", "layout");
  redirect("/werkzeug");
}
