"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { Prisma } from "@/generated/prisma/client";
import { type Feldfehler, pruefeAuftrag } from "@/lib/auftrag-eingabe";
import { aendereAuftrag, legeAuftragAn } from "@/lib/auftraege";
import { db } from "@/lib/db";

export type Formularstand = { fehler: Feldfehler; meldung?: string };

/** Speichert das Auftragsformular. Ohne Nummer entsteht ein neuer Auftrag. */
export async function speichereAuftrag(
  auftragNr: number | null,
  _vorher: Formularstand,
  formular: FormData,
): Promise<Formularstand> {
  const ergebnis = pruefeAuftrag(Object.fromEntries(formular));
  if (!ergebnis.ok) return { fehler: ergebnis.fehler };

  let gespeichert;
  try {
    gespeichert =
      auftragNr === null
        ? await legeAuftragAn(db, ergebnis.eingabe)
        : await aendereAuftrag(db, auftragNr, ergebnis.eingabe);
  } catch (fehler) {
    // P2025: Der gewählte Kunde oder der Auftrag ist nicht (mehr) vorhanden.
    if (
      fehler instanceof Prisma.PrismaClientKnownRequestError &&
      fehler.code === "P2025"
    ) {
      return {
        fehler: {},
        meldung:
          "Der Kunde oder der Auftrag ist nicht mehr vorhanden. Lade die Seite neu und versuch es noch einmal.",
      };
    }
    console.error(fehler);
    return {
      fehler: {},
      meldung:
        "Der Auftrag wurde nicht gespeichert. Deine Eingaben stehen noch hier, versuch es bitte noch einmal.",
    };
  }

  revalidatePath("/", "layout");
  redirect(`/auftraege/${gespeichert.auftragNr}?gespeichert=1`);
}
