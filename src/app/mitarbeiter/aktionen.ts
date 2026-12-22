"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import * as anmeldung from "@/lib/anmeldung";
import { db } from "@/lib/db";
import { type Formularstand, sammleFehler } from "@/lib/eingabe";
import { aendereMitarbeiter, legeMitarbeiterAn } from "@/lib/mitarbeiter";
import { mitarbeiterdaten } from "@/lib/mitarbeiter-eingabe";
import { speichereStundensaetze, stundensatzdaten } from "@/lib/rechnungen";
import { speichere } from "@/lib/speichern";

/** Speichert das Mitarbeiterformular. Ohne Nummer entsteht eine neue Person. */
export async function speichereMitarbeiter(
  mitarbeiterNr: number | null,
  _vorher: Formularstand,
  formular: FormData,
): Promise<Formularstand> {
  const geprueft = mitarbeiterdaten.safeParse(Object.fromEntries(formular));
  if (!geprueft.success) return { fehler: sammleFehler(geprueft) };

  const ergebnis = await speichere("mitarbeiter", () =>
    mitarbeiterNr === null
      ? legeMitarbeiterAn(db, geprueft.data)
      : aendereMitarbeiter(db, mitarbeiterNr, geprueft.data),
  );
  if (!ergebnis.ok) return ergebnis.stand;

  revalidatePath("/", "layout");
  redirect("/mitarbeiter");
}

export async function speichereSaetze(
  _vorher: Formularstand,
  formular: FormData,
): Promise<Formularstand> {
  const geprueft = stundensatzdaten.safeParse(Object.fromEntries(formular));
  if (!geprueft.success) return { fehler: sammleFehler(geprueft) };

  const ergebnis = await speichere("mitarbeiter", () =>
    speichereStundensaetze(db, geprueft.data),
  );
  if (!ergebnis.ok) return ergebnis.stand;
  revalidatePath("/", "layout");
  return { fehler: {}, erfolg: "Stundensätze gespeichert" };
}

export async function setzeStartpasswort(
  mitarbeiterNr: number,
  _vorher: Formularstand,
  formular: FormData,
): Promise<Formularstand> {
  const geprueft = anmeldung.startpasswortdaten.safeParse(Object.fromEntries(formular));
  if (!geprueft.success) return { fehler: sammleFehler(geprueft) };

  const ergebnis = await speichere("mitarbeiter", () =>
    anmeldung.setzeStartpasswort(db, mitarbeiterNr, geprueft.data.startpasswort),
  );
  if (!ergebnis.ok) return ergebnis.stand;
  revalidatePath("/", "layout");
  return { fehler: {}, erfolg: "Startpasswort gespeichert" };
}

export async function entzieheZugang(mitarbeiterNr: number): Promise<Formularstand> {
  const ergebnis = await speichere("mitarbeiter", () =>
    anmeldung.entzieheZugang(db, mitarbeiterNr),
  );
  if (!ergebnis.ok) return ergebnis.stand;
  revalidatePath("/", "layout");
  redirect("/mitarbeiter");
}
