"use server";

import { revalidatePath } from "next/cache";
import {
  angebotsdaten,
  setzeUnterschrift,
  speichereAngebot,
  UNTERZEICHNER,
  type Unterzeichner,
} from "@/lib/angebote";
import { ausListe } from "@/lib/auswahl";
import { db } from "@/lib/db";
import { type Formularstand, sammleFehler } from "@/lib/eingabe";
import { speichere } from "@/lib/speichern";

export async function speichereBetrag(
  auftragNr: number,
  _vorher: Formularstand,
  formular: FormData,
): Promise<Formularstand> {
  const geprueft = angebotsdaten.safeParse(Object.fromEntries(formular));
  if (!geprueft.success) return { fehler: sammleFehler(geprueft) };

  const ergebnis = await speichere("auftraege", () =>
    speichereAngebot(db, auftragNr, geprueft.data.betrag),
  );
  if (!ergebnis.ok) return ergebnis.stand;
  revalidatePath("/", "layout");
  return { fehler: {}, erfolg: "Angebot gespeichert" };
}

export async function unterschreibe(
  auftragNr: number,
  wer: Unterzeichner,
  unterschrieben: boolean,
  gesehenerBetrag: number,
): Promise<Formularstand> {
  // Der Wert kommt aus dem Browser. Alles außer „kunde“ verlangt das Recht des Inhabers.
  const unterzeichner = ausListe(UNTERZEICHNER, wer) ?? "inhaber";
  const ergebnis = await speichere(
    unterzeichner === "kunde" ? "auftraege" : "unterschreiben",
    () =>
      setzeUnterschrift(
        db,
        auftragNr,
        unterzeichner,
        unterschrieben,
        gesehenerBetrag,
      ),
  );
  if (!ergebnis.ok) return ergebnis.stand;
  revalidatePath("/", "layout");
  return { fehler: {}, erfolg: "Gespeichert" };
}
