"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { type Formularstand, sammleFehler } from "@/lib/eingabe";
import { stundendaten } from "@/lib/einsatz-eingabe";
import {
  aendereVerbrauch,
  erfasseMaterial,
  erfasseStunden,
  erledigeAuftrag,
  oeffneAuftragWieder,
  type Person,
} from "@/lib/erfassung";
import { mengendaten, verbrauchsdaten } from "@/lib/material-eingabe";
import * as protokolle from "@/lib/protokoll";
import { defektdaten, protokolldaten } from "@/lib/protokoll";
import { speichere, speichereAls } from "@/lib/speichern";

// Diese Aktionen bleiben auf der Seite und melden den Erfolg im Formular.

async function erfasse(
  erfolg: string,
  arbeit: (person: Person) => Promise<void>,
): Promise<Formularstand> {
  const ergebnis = await speichereAls(arbeit);
  if (!ergebnis.ok) return ergebnis.stand;
  revalidatePath("/", "layout");
  return { fehler: {}, erfolg };
}

export async function speichereStunden(
  einsatzId: number,
  _vorher: Formularstand,
  formular: FormData,
) {
  const geprueft = stundendaten.safeParse(Object.fromEntries(formular));
  if (!geprueft.success) return { fehler: sammleFehler(geprueft) };
  return erfasse("Stunden gespeichert", (person) =>
    erfasseStunden(db, einsatzId, person, geprueft.data),
  );
}

export async function fuegeMaterialHinzu(
  einsatzId: number,
  _vorher: Formularstand,
  formular: FormData,
) {
  const geprueft = verbrauchsdaten.safeParse(Object.fromEntries(formular));
  if (!geprueft.success) return { fehler: sammleFehler(geprueft) };
  return erfasse("Material gespeichert", (person) =>
    erfasseMaterial(db, einsatzId, person, geprueft.data),
  );
}

export async function speichereMenge(
  einsatzId: number,
  verbrauchId: number,
  _vorher: Formularstand,
  formular: FormData,
) {
  const geprueft = mengendaten.safeParse(Object.fromEntries(formular));
  if (!geprueft.success) return { fehler: sammleFehler(geprueft) };
  return erfasse("Menge geändert", (person) =>
    aendereVerbrauch(db, einsatzId, person, verbrauchId, geprueft.data.menge),
  );
}

export async function entferneMaterial(einsatzId: number, verbrauchId: number) {
  return erfasse("Material entfernt", (person) =>
    aendereVerbrauch(db, einsatzId, person, verbrauchId, 0),
  );
}

export async function erledige(einsatzId: number) {
  return erfasse("Auftrag erledigt", (person) =>
    erledigeAuftrag(db, einsatzId, person),
  );
}

export async function oeffneWieder(auftragNr: number): Promise<Formularstand> {
  const ergebnis = await speichere("planen", () =>
    oeffneAuftragWieder(db, auftragNr),
  );
  if (!ergebnis.ok) return ergebnis.stand;
  revalidatePath("/", "layout");
  return { fehler: {}, erfolg: "Auftrag wieder geöffnet" };
}

export async function speichereProtokoll(
  einsatzId: number,
  bisher: string,
  _vorher: Formularstand,
  formular: FormData,
) {
  const geprueft = protokolldaten.safeParse(Object.fromEntries(formular));
  if (!geprueft.success) return { fehler: sammleFehler(geprueft) };
  return erfasse("Protokoll gespeichert", (person) =>
    protokolle.speichereProtokoll(db, einsatzId, person, {
      protokoll: geprueft.data.protokoll,
      bisher,
    }),
  );
}

export async function meldeDefekt(
  einsatzId: number,
  _vorher: Formularstand,
  formular: FormData,
) {
  const geprueft = defektdaten.safeParse(Object.fromEntries(formular));
  if (!geprueft.success) return { fehler: sammleFehler(geprueft) };
  return erfasse("Reparaturauftrag angelegt", (person) =>
    protokolle.meldeDefekt(db, einsatzId, person, geprueft.data.defekt),
  );
}
