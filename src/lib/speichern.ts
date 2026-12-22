import { Prisma } from "@/generated/prisma/client";
import { type Formularstand, Regelverstoss } from "./eingabe";
import { darf, type Recht } from "./rechte";
import { angemeldet } from "./sitzung";

type Ergebnis<T> = { ok: true; wert: T } | { ok: false; stand: Formularstand };

const meldung = (text: string) => ({
  ok: false as const,
  stand: { fehler: {}, meldung: text },
});

/** Prüft das Recht, speichert und übersetzt Fehler in Meldungen für das Formular. */
export async function speichere<T>(
  recht: Recht | null,
  arbeit: () => Promise<T>,
): Promise<Ergebnis<T>> {
  if (recht) {
    const person = await angemeldet();
    if (!person || !darf(person.rolle, recht)) {
      return meldung("Dafür fehlt dir das Recht. Es wurde nichts gespeichert.");
    }
  }
  try {
    return { ok: true, wert: await arbeit() };
  } catch (fehler) {
    if (fehler instanceof Regelverstoss) {
      return { ok: false, stand: { fehler: { [fehler.feld]: fehler.message } } };
    }
    if (
      fehler instanceof Prisma.PrismaClientKnownRequestError &&
      fehler.code === "P2025"
    ) {
      return meldung(
        "Ein Teil der Daten ist nicht mehr vorhanden. Lade die Seite neu und versuch es noch einmal.",
      );
    }
    console.error(fehler);
    return meldung(
      "Es wurde nichts gespeichert. Deine Eingaben stehen noch hier, versuch es bitte noch einmal.",
    );
  }
}
