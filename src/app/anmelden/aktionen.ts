"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import {
  ANMELDUNG_FALSCH,
  anmeldedaten,
  passwortdaten,
  pruefeAnmeldung,
  richteEin,
} from "@/lib/anmeldung";
import { db } from "@/lib/db";
import { type Formularstand, sammleFehler } from "@/lib/eingabe";
import { leseNummer } from "@/lib/format";
import { mitarbeiterdaten } from "@/lib/mitarbeiter-eingabe";
import { istOeffentlich } from "@/lib/oeffentlich";
import { meldeAb, meldeAn } from "@/lib/sitzung";
import { speichere } from "@/lib/speichern";

export async function anmelden(
  _vorher: Formularstand,
  formular: FormData,
): Promise<Formularstand> {
  const geprueft = anmeldedaten.safeParse(Object.fromEntries(formular));
  if (!geprueft.success) return { fehler: sammleFehler(geprueft) };
  const mitarbeiterNr = await pruefeAnmeldung(db, geprueft.data);
  if (!mitarbeiterNr) return { fehler: {}, meldung: ANMELDUNG_FALSCH };
  await meldeAn(mitarbeiterNr);
  revalidatePath("/", "layout");
  redirect("/plan");
}

export async function abmelden() {
  await meldeAb();
  revalidatePath("/", "layout");
  redirect("/anmelden");
}

/** Ohne Anmeldung aufrufbar, dafür nur auf dem eigenen Rechner und solange kein Inhaber Zugang hat. */
export async function speichereEinrichtung(
  _vorher: Formularstand,
  formular: FormData,
): Promise<Formularstand> {
  if (istOeffentlich()) {
    return { fehler: {}, meldung: "Den ersten Zugang richtest du direkt auf dem Server ein." };
  }
  const eingaben = Object.fromEntries(formular);
  const passwort = passwortdaten.safeParse(eingaben);
  const vorhanden = leseNummer(String(eingaben.mitarbeiterNr ?? ""));
  const neu = mitarbeiterdaten.safeParse({ ...eingaben, rolle: "Inhaber" });
  if (!passwort.success || (!vorhanden && !neu.success)) {
    return { fehler: sammleFehler(...(vorhanden ? [passwort] : [neu, passwort])) };
  }
  const wer = vorhanden ? { mitarbeiterNr: vorhanden } : neu.data;
  if (!wer) return { fehler: {} };

  const ergebnis = await speichere(null, () => richteEin(db, wer, passwort.data.neu));
  if (!ergebnis.ok) return ergebnis.stand;
  await meldeAn(ergebnis.wert);
  revalidatePath("/", "layout");
  redirect("/mitarbeiter");
}
