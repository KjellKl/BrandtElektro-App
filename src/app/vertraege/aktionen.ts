"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { type Formularstand, sammleFehler } from "@/lib/eingabe";
import { legePruefauftragAn, pruefauftragsdaten } from "@/lib/pruefungen";
import { speichere } from "@/lib/speichern";
import {
  aendereVertrag,
  legeVertragAn,
  rechneVertragAb,
  vertragsdaten,
} from "@/lib/vertraege";

/** Speichert das Vertragsformular. Ohne vertragNr entsteht ein neuer Vertrag. */
export async function speichereVertrag(
  { kundenNr, vertragNr }: { kundenNr: number; vertragNr?: number },
  _vorher: Formularstand,
  formular: FormData,
): Promise<Formularstand> {
  const geprueft = vertragsdaten.safeParse(Object.fromEntries(formular));
  if (!geprueft.success) return { fehler: sammleFehler(geprueft) };

  const ergebnis = await speichere("abrechnen", async () => {
    if (!vertragNr) return (await legeVertragAn(db, kundenNr, geprueft.data)).vertragNr;
    await aendereVertrag(db, vertragNr, geprueft.data);
    return vertragNr;
  });
  if (!ergebnis.ok) return ergebnis.stand;

  revalidatePath("/", "layout");
  redirect(`/vertraege/${ergebnis.wert}`);
}

export async function berechnePauschale(
  vertragNr: number,
  gesehen: { jahr: Date; betrag: number },
): Promise<Formularstand> {
  const ergebnis = await speichere("abrechnen", () =>
    rechneVertragAb(db, vertragNr, gesehen),
  );
  if (!ergebnis.ok) return ergebnis.stand;
  revalidatePath("/", "layout");
  redirect(`/rechnungen/${ergebnis.wert.rechnungsNr}`);
}

export async function speicherePruefauftrag(
  vertragNr: number,
  _vorher: Formularstand,
  formular: FormData,
): Promise<Formularstand> {
  const geprueft = pruefauftragsdaten.safeParse(Object.fromEntries(formular));
  if (!geprueft.success) return { fehler: sammleFehler(geprueft) };

  const ergebnis = await speichere("auftraege", () =>
    legePruefauftragAn(db, vertragNr, geprueft.data),
  );
  if (!ergebnis.ok) return ergebnis.stand;
  revalidatePath("/", "layout");
  redirect(`/auftraege/${ergebnis.wert.auftragNr}?gespeichert=1`);
}
