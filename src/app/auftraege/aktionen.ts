"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { pruefeAuftrag } from "@/lib/auftrag-eingabe";
import { aendereAuftrag, legeAuftragAn } from "@/lib/auftraege";
import { db } from "@/lib/db";
import type { Formularstand } from "@/lib/eingabe";
import { speichere } from "@/lib/speichern";

/** Speichert das Auftragsformular. Ohne Nummer entsteht ein neuer Auftrag. */
export async function speichereAuftrag(
  auftragNr: number | null,
  _vorher: Formularstand,
  formular: FormData,
): Promise<Formularstand> {
  const geprueft = pruefeAuftrag(Object.fromEntries(formular));
  if (!geprueft.ok) return { fehler: geprueft.fehler };

  const ergebnis = await speichere("auftraege", () =>
    auftragNr === null
      ? legeAuftragAn(db, geprueft.eingabe)
      : aendereAuftrag(db, auftragNr, geprueft.eingabe),
  );
  if (!ergebnis.ok) return ergebnis.stand;

  revalidatePath("/", "layout");
  redirect(`/auftraege/${ergebnis.wert.auftragNr}?gespeichert=1`);
}
