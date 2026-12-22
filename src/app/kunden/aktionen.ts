"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { type Formularstand, sammleFehler } from "@/lib/eingabe";
import { kundendaten } from "@/lib/kunde-eingabe";
import { aendereKunde } from "@/lib/kunden";
import { speichere } from "@/lib/speichern";

export async function speichereKunde(
  kundenNr: number,
  _vorher: Formularstand,
  formular: FormData,
): Promise<Formularstand> {
  const geprueft = kundendaten.safeParse(Object.fromEntries(formular));
  if (!geprueft.success) return { fehler: sammleFehler(geprueft) };

  const ergebnis = await speichere("auftraege", () =>
    aendereKunde(db, kundenNr, geprueft.data),
  );
  if (!ergebnis.ok) return ergebnis.stand;

  revalidatePath("/", "layout");
  redirect(`/kunden/${kundenNr}`);
}
