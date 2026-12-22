"use server";

import { revalidatePath } from "next/cache";
import { ausListe } from "@/lib/auswahl";
import { db } from "@/lib/db";
import { type Formularstand, sammleFehler } from "@/lib/eingabe";
import {
  type Mahnschritt,
  RECHNUNGSSTATUS,
  type Rechnungsstatus,
} from "@/lib/mahnregel";
import { speichere } from "@/lib/speichern";
import {
  halteSchrittFest,
  markiereBezahlt,
  nimmZurueck,
  zahlungsdaten,
} from "@/lib/zahlungen";

async function aendere(arbeit: () => Promise<void>): Promise<Formularstand> {
  const ergebnis = await speichere("abrechnen", arbeit);
  if (!ergebnis.ok) return ergebnis.stand;
  revalidatePath("/", "layout");
  return { fehler: {}, erfolg: "Gespeichert" };
}

export async function speichereSchritt(rechnungsNr: number, schritt: Mahnschritt) {
  return aendere(() => halteSchrittFest(db, rechnungsNr, schritt));
}

export async function speichereZahlung(
  rechnungsNr: number,
  _vorher: Formularstand,
  formular: FormData,
): Promise<Formularstand> {
  const geprueft = zahlungsdaten.safeParse(Object.fromEntries(formular));
  if (!geprueft.success) return { fehler: sammleFehler(geprueft) };
  return aendere(() => markiereBezahlt(db, rechnungsNr, geprueft.data.bezahltAm));
}

export async function nimmSchrittZurueck(rechnungsNr: number, status: Rechnungsstatus) {
  return aendere(() =>
    nimmZurueck(db, rechnungsNr, ausListe(RECHNUNGSSTATUS, status) ?? "offen"),
  );
}
