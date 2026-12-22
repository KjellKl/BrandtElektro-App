"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import * as anmeldung from "@/lib/anmeldung";
import { db } from "@/lib/db";
import { type Formularstand, sammleFehler } from "@/lib/eingabe";
import { meldeAn, verlangeSitzung } from "@/lib/sitzung";
import { speichere } from "@/lib/speichern";

/** Ändert immer nur das eigene Passwort. Alle anderen Geräte sind danach abgemeldet. */
export async function waehlePasswort(
  _vorher: Formularstand,
  formular: FormData,
): Promise<Formularstand> {
  const { person, startpasswort } = await verlangeSitzung();
  const schema = startpasswort ? anmeldung.passwortdaten : anmeldung.passwortwechsel;
  const geprueft = schema.safeParse(Object.fromEntries(formular));
  if (!geprueft.success) return { fehler: sammleFehler(geprueft) };

  const ergebnis = await speichere(null, () =>
    anmeldung.waehlePasswort(db, person.mitarbeiterNr, geprueft.data),
  );
  if (!ergebnis.ok) return ergebnis.stand;
  await meldeAn(person.mitarbeiterNr);
  revalidatePath("/", "layout");
  redirect(startpasswort ? "/plan" : "/passwort?gespeichert=1");
}
