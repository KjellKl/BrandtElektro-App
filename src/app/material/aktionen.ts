"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { type Formularstand, sammleFehler } from "@/lib/eingabe";
import { aendereMaterial, legeMaterialAn } from "@/lib/material";
import { materialdaten } from "@/lib/material-eingabe";
import { speichere } from "@/lib/speichern";

/** Speichert das Materialformular. Ohne bisher entsteht ein neues Material. */
export async function speichereMaterial(
  bisher: { materialNr: number; lagerbestand: number } | null,
  _vorher: Formularstand,
  formular: FormData,
): Promise<Formularstand> {
  const geprueft = materialdaten.safeParse(Object.fromEntries(formular));
  if (!geprueft.success) return { fehler: sammleFehler(geprueft) };

  const ergebnis = await speichere("material", () =>
    bisher
      ? aendereMaterial(db, bisher.materialNr, bisher.lagerbestand, geprueft.data)
      : legeMaterialAn(db, geprueft.data),
  );
  if (!ergebnis.ok) return ergebnis.stand;

  revalidatePath("/", "layout");
  redirect("/material");
}
