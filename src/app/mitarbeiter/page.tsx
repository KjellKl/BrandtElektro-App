import { Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Stundensatzformular } from "@/components/stundensatzformular";
import { rollenname } from "@/lib/auswahl";
import { db } from "@/lib/db";
import { ladeMitarbeiter, ladeZugangsstand } from "@/lib/mitarbeiter";
import { ladeStundensaetze } from "@/lib/rechnungen";
import { verlangeAnmeldung } from "@/lib/sitzung";

export const metadata: Metadata = { title: "Mitarbeiter" };

export default async function MitarbeiterSeite() {
  await verlangeAnmeldung("mitarbeiter");
  const personen = await ladeMitarbeiter(db);
  const zugangsstand = await ladeZugangsstand(db);

  return (
    <>
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <h1 className="titel">Mitarbeiter</h1>
        <Link href="/mitarbeiter/neu" className="knopf knopf-haupt">
          <Plus aria-hidden className="size-5" />
          Neuer Mitarbeiter
        </Link>
      </div>
      <div className="karte overflow-hidden">
        <table className="w-full">
          <thead className="border-b border-linie">
            <tr>
              <th className="kopfzelle">Name</th>
              <th className="kopfzelle">Rolle</th>
              <th className="kopfzelle">Qualifikation</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-linie">
            {personen.map((person) => (
              <tr
                key={person.mitarbeiterNr}
                className="relative align-top transition-colors hover:bg-stein/60"
              >
                <td className="px-5 py-4 wrap-anywhere">
                  <Link
                    href={`/mitarbeiter/${person.mitarbeiterNr}`}
                    className="font-medium after:absolute after:inset-0"
                  >
                    {person.name}
                  </Link>
                  {zugangsstand(person.mitarbeiterNr) !== "eigenes" && (
                    <span className="mt-0.5 block text-sm text-tinte-leise">
                      {zugangsstand(person.mitarbeiterNr) === "keiner"
                        ? "noch kein Zugang"
                        : "noch kein eigenes Passwort"}
                    </span>
                  )}
                </td>
                <td className="px-5 py-4">{rollenname(person.rolle)}</td>
                <td className="px-5 py-4">
                  {person.qualifikation ?? (
                    <span className="text-tinte-leise">keine</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <section id="stundensaetze" className="mt-12">
        <h2 className="mb-4 text-2xl font-semibold">Stundensätze</h2>
        <Stundensatzformular saetze={await ladeStundensaetze(db)} />
      </section>
    </>
  );
}
