"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { type Formularstand, sammleFehler } from "@/lib/eingabe";
import { aendereEinsatz, planeEinsatz, sageEinsatzAb } from "@/lib/einsaetze";
import { einsatzdaten } from "@/lib/einsatz-eingabe";
import { tagAlsText } from "@/lib/format";
import { speichere } from "@/lib/speichern";

type Ziel = { auftragNr: number } | { einsatzId: number };

/** Plant einen neuen Einsatz oder ändert einen bestehenden. */
export async function speichereEinsatz(
  ziel: Ziel,
  _vorher: Formularstand,
  formular: FormData,
): Promise<Formularstand> {
  const geprueft = einsatzdaten.safeParse({
    ...Object.fromEntries(formular),
    team: formular.getAll("team"),
  });
  if (!geprueft.success) return { fehler: sammleFehler(geprueft) };

  const ergebnis = await speichere("planen", () =>
    "einsatzId" in ziel
      ? aendereEinsatz(db, ziel.einsatzId, geprueft.data)
      : planeEinsatz(db, ziel.auftragNr, geprueft.data),
  );
  if (!ergebnis.ok) return ergebnis.stand;

  revalidatePath("/", "layout");
  redirect(`/plan?tag=${tagAlsText(geprueft.data.datum)}`);
}

export async function sageAb(
  einsatzId: number,
  tag: string,
): Promise<Formularstand> {
  const ergebnis = await speichere("planen", () => sageEinsatzAb(db, einsatzId));
  if (!ergebnis.ok) return ergebnis.stand;

  revalidatePath("/", "layout");
  redirect(`/plan?tag=${encodeURIComponent(tag)}`);
}
