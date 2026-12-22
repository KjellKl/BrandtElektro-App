import { SearchX, Users } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Hinweis } from "@/components/anzeige";
import { Filterleiste } from "@/components/filterleiste";
import { db } from "@/lib/db";
import { formatKundenNr } from "@/lib/format";
import { sucheKunden } from "@/lib/kunden";
import { verlangeAnmeldung } from "@/lib/sitzung";

export const metadata: Metadata = { title: "Kunden" };

export default async function KundenSeite({ searchParams }: PageProps<"/kunden">) {
  await verlangeAnmeldung("auftraege");
  const parameter = await searchParams;
  const suche = typeof parameter.suche === "string" ? parameter.suche : "";
  const gefiltert = Boolean(suche.trim());
  const kunden = await sucheKunden(db, suche);

  return (
    <>
      <h1 className="titel mb-8">Kunden</h1>
      {(gefiltert || kunden.length > 0) && (
        <Filterleiste
          suchlabel="Kunden durchsuchen"
          platzhalter="Name, Adresse oder Kundennummer"
          werte={{ suche }}
        />
      )}
      {kunden.length > 0 ? (
        <div className="karte overflow-hidden">
          <table className="w-full">
            <thead className="border-b border-linie">
              <tr>
                <th className="kopfzelle hidden sm:table-cell">Nummer</th>
                <th className="kopfzelle">Kunde</th>
                <th className="kopfzelle hidden sm:table-cell">Typ</th>
                <th className="kopfzelle text-right">Aufträge</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-linie">
              {kunden.map((kunde) => (
                <tr
                  key={kunde.kundenNr}
                  className="relative align-top transition-colors hover:bg-stein/60"
                >
                  <td className="hidden px-5 py-4 text-tinte-leise tabular-nums sm:table-cell">
                    {formatKundenNr(kunde.kundenNr)}
                  </td>
                  <td className="px-5 py-4 wrap-anywhere">
                    <Link
                      href={`/kunden/${kunde.kundenNr}`}
                      className="font-medium after:absolute after:inset-0"
                    >
                      {kunde.name}
                    </Link>
                    <span className="block text-sm text-tinte-leise">
                      {kunde.adresse}
                    </span>
                  </td>
                  <td className="hidden px-5 py-4 sm:table-cell">
                    {kunde.kundentyp}
                    {kunde.stammkunde && (
                      <span className="block text-sm text-tinte-leise">
                        Stammkunde
                      </span>
                    )}
                  </td>
                  <td className="px-5 py-4 text-right tabular-nums">
                    {kunde._count.auftraege}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : gefiltert ? (
        <Hinweis Icon={SearchX} titel="Kein Kunde passt dazu">
          <p>Probier nur einen Teil des Namens oder die Straße.</p>
          <Link href="/kunden" className="textlink">
            Alle Kunden anzeigen
          </Link>
        </Hinweis>
      ) : (
        <Hinweis Icon={Users} titel="Noch keine Kunden">
          <p>Neue Kunden legst du direkt beim Erfassen eines Auftrags an.</p>
          <Link href="/auftraege/neu" className="textlink">
            Auftrag erfassen
          </Link>
        </Hinweis>
      )}
    </>
  );
}
