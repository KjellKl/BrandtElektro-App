"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { type Formularstand, sammleFehler } from "@/lib/eingabe";
import { findeMitarbeiter, legeErstenInhaberAn } from "@/lib/mitarbeiter";
import { mitarbeiterdaten } from "@/lib/mitarbeiter-eingabe";
import { meldeAb, meldeAn } from "@/lib/sitzung";
import { speichere } from "@/lib/speichern";

export async function anmelden(mitarbeiterNr: number) {
  if (!(await findeMitarbeiter(db, mitarbeiterNr))) redirect("/anmelden");
  await meldeAn(mitarbeiterNr);
  revalidatePath("/", "layout");
  redirect("/plan");
}

export async function abmelden() {
  await meldeAb();
  revalidatePath("/", "layout");
  redirect("/anmelden");
}

export async function richteEin(
  _vorher: Formularstand,
  formular: FormData,
): Promise<Formularstand> {
  const geprueft = mitarbeiterdaten.safeParse({
    ...Object.fromEntries(formular),
    rolle: "Inhaber",
  });
  if (!geprueft.success) return { fehler: sammleFehler(geprueft) };

  // Ohne Recht aufrufbar, dafür nur, solange es noch niemanden gibt.
  const ergebnis = await speichere(null, () =>
    legeErstenInhaberAn(db, geprueft.data),
  );
  if (!ergebnis.ok) return ergebnis.stand;

  await meldeAn(ergebnis.wert.mitarbeiterNr);
  revalidatePath("/", "layout");
  redirect("/mitarbeiter");
}
