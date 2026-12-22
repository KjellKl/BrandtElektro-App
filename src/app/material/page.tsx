import { Package, Plus, SearchX } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Hinweis } from "@/components/anzeige";
import { Filterleiste } from "@/components/filterleiste";
import { db } from "@/lib/db";
import { formatEuro, formatMaterialNr, formatZahl } from "@/lib/format";
import { sucheMaterial } from "@/lib/material";
import { verlangeAnmeldung } from "@/lib/sitzung";

export const metadata: Metadata = { title: "Material" };

export default async function MaterialSeite({
  searchParams,
}: PageProps<"/material">) {
  await verlangeAnmeldung("material");
  const parameter = await searchParams;
  const suche = typeof parameter.suche === "string" ? parameter.suche : "";
  const gefiltert = Boolean(suche.trim());
  const material = await sucheMaterial(db, suche);

  return (
    <>
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <h1 className="titel">Material</h1>
        <Link href="/material/neu" className="knopf knopf-haupt">
          <Plus aria-hidden className="size-5" />
          Neues Material
        </Link>
      </div>
      {(gefiltert || material.length > 0) && (
        <Filterleiste
          suchlabel="Material durchsuchen"
          platzhalter="Bezeichnung oder Nummer"
          werte={{ suche }}
        />
      )}
      {material.length > 0 ? (
        <div className="karte overflow-hidden">
          <table className="w-full">
            <thead className="border-b border-linie">
              <tr>
                <th className="kopfzelle hidden sm:table-cell">Nummer</th>
                <th className="kopfzelle">Bezeichnung</th>
                <th className="kopfzelle text-right">Lager</th>
                <th className="kopfzelle hidden text-right sm:table-cell">Einkauf</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-linie">
              {material.map((eintrag) => (
                <tr
                  key={eintrag.materialNr}
                  className="relative align-top transition-colors hover:bg-stein/60"
                >
                  <td className="hidden px-5 py-4 text-tinte-leise tabular-nums sm:table-cell">
                    {formatMaterialNr(eintrag.materialNr)}
                  </td>
                  <td className="px-5 py-4 wrap-anywhere">
                    <Link
                      href={`/material/${eintrag.materialNr}`}
                      className="font-medium after:absolute after:inset-0"
                    >
                      {eintrag.bezeichnung}
                    </Link>
                    <span className="block text-sm text-tinte-leise tabular-nums sm:hidden">
                      Einkauf {formatEuro(eintrag.einkaufspreis)}
                    </span>
                  </td>
                  <td
                    className={`px-5 py-4 text-right whitespace-nowrap tabular-nums ${eintrag.lagerbestand < 0 ? "font-medium text-fehler" : ""}`}
                  >
                    {formatZahl(eintrag.lagerbestand)} {eintrag.einheit}
                    {eintrag.lagerbestand < 0 && (
                      <span className="block text-sm">Bestand prüfen</span>
                    )}
                  </td>
                  <td className="hidden px-5 py-4 text-right whitespace-nowrap tabular-nums sm:table-cell">
                    {formatEuro(eintrag.einkaufspreis)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : gefiltert ? (
        <Hinweis Icon={SearchX} titel="Kein Material passt dazu">
          <p>Probier nur einen Teil der Bezeichnung.</p>
          <Link href="/material" className="textlink">
            Alles Material anzeigen
          </Link>
        </Hinweis>
      ) : (
        <Hinweis Icon={Package} titel="Noch kein Material">
          <p>Monteure können nur Material erfassen, das hier angelegt ist.</p>
          <Link href="/material/neu" className="textlink">
            Erstes Material anlegen
          </Link>
        </Hinweis>
      )}
    </>
  );
}
