import { Prisma } from "@/generated/prisma/client";
import { type Formularstand, KeinRecht, Regelverstoss } from "./eingabe";
import { darf, type Recht } from "./rechte";
import { angemeldet } from "./sitzung";

type Ergebnis<T> = { ok: true; wert: T } | { ok: false; stand: Formularstand };

const meldung = (text: string) => ({
  ok: false as const,
  stand: { fehler: {}, meldung: text },
});

const KEIN_RECHT = "Dafür fehlt dir das Recht. Es wurde nichts gespeichert.";

/** Prüft das Recht, speichert und übersetzt Fehler in Meldungen für das Formular. */
export async function speichere<T>(
  recht: Recht | null,
  arbeit: () => Promise<T>,
): Promise<Ergebnis<T>> {
  if (recht) {
    const person = await angemeldet();
    if (!person || !darf(person.rolle, recht)) return meldung(KEIN_RECHT);
  }
  try {
    return { ok: true, wert: await arbeit() };
  } catch (fehler) {
    if (fehler instanceof Regelverstoss) {
      return { ok: false, stand: { fehler: { [fehler.feld]: fehler.message } } };
    }
    if (fehler instanceof KeinRecht) return meldung(KEIN_RECHT);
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

type Person = NonNullable<Awaited<ReturnType<typeof angemeldet>>>;

/** Wie speichere, wenn das Recht vom Einsatz abhängt. Die Arbeit prüft es dann selbst. */
export function speichereAls<T>(arbeit: (person: Person) => Promise<T>) {
  return speichere(null, async () => {
    const person = await angemeldet();
    if (!person) throw new KeinRecht();
    return arbeit(person);
  });
}
