import type { Metadata } from "next";
import { Einrichtung } from "@/components/mitarbeiterformular";
import { rollenname } from "@/lib/auswahl";
import { db } from "@/lib/db";
import { ladeMitarbeiter } from "@/lib/mitarbeiter";
import { angemeldet } from "@/lib/sitzung";
import { anmelden } from "./aktionen";

export const metadata: Metadata = { title: "Anmelden" };

export default async function AnmeldenSeite() {
  // Liest das Cookie, damit die Seite immer den aktuellen Stand zeigt.
  const person = await angemeldet();
  const personen = await ladeMitarbeiter(db);

  if (personen.length === 0) {
    return (
      <div className="mx-auto max-w-2xl">
        <h1 className="titel mb-4">Willkommen</h1>
        <p className="mb-8 text-lg">
          Leg zuerst den Inhaber an. Er trägt danach alle anderen Mitarbeiter ein.
        </p>
        <Einrichtung />
      </div>
    );
  }
  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="titel mb-8">Wer bist du?</h1>
      <ul className="karte divide-y divide-linie overflow-hidden">
        {personen.map(({ mitarbeiterNr, name, rolle }) => (
          <li key={mitarbeiterNr}>
            <form action={anmelden.bind(null, mitarbeiterNr)}>
              <button
                type="submit"
                aria-current={mitarbeiterNr === person?.mitarbeiterNr || undefined}
                className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left transition-colors -outline-offset-2! hover:bg-stein/60"
              >
                <span className="min-w-0 text-lg font-medium wrap-anywhere">{name}</span>
                <span className="text-tinte-leise">{rollenname(rolle)}</span>
              </button>
            </form>
          </li>
        ))}
      </ul>
    </div>
  );
}
