import Link from "next/link";
import type { Planeinsatz } from "@/lib/einsaetze";
import { formatUhrzeit } from "@/lib/einsatzregeln";
import { formatTagKurz, formatWochentag } from "@/lib/woche";

type Person = { mitarbeiterNr: number; name: string; qualifikation: string | null };

/** Eine Zeile je Person, eine Spalte je Tag. */
export function Wochentabelle({
  tage,
  heute,
  personen,
  einsaetze,
  ziel,
}: {
  tage: Date[];
  heute: Date;
  personen: Person[];
  einsaetze: Planeinsatz[];
  ziel: (einsatz: Planeinsatz) => string;
}) {
  return (
    <div className="karte overflow-x-auto">
      <table className="w-full min-w-4xl table-fixed">
        <thead className="border-b border-linie">
          <tr>
            <th className="kopfzelle w-36">Person</th>
            {tage.map((tag) => {
              const istHeute = +tag === +heute;
              return (
                <th
                  key={+tag}
                  aria-current={istHeute ? "date" : undefined}
                  className={`kopfzelle border-l border-linie px-2 tabular-nums ${istHeute ? "bg-kupfer-hell text-kupfer-dunkel" : ""}`}
                >
                  {formatWochentag(tag)} {formatTagKurz(tag)}
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody className="divide-y divide-linie">
          {personen.map((person) => (
            <tr key={person.mitarbeiterNr} className="align-top">
              <th scope="row" className="px-5 py-4 text-left font-medium wrap-anywhere">
                {person.name}
                <span className="block text-sm font-normal text-tinte-leise">
                  {person.qualifikation}
                </span>
              </th>
              {tage.map((tag) => (
                <td key={+tag} className="space-y-1.5 border-l border-linie p-1.5">
                  {einsaetze
                    .filter(
                      (einsatz) =>
                        +einsatz.datum === +tag &&
                        einsatz.mitarbeiter.mitarbeiterNr === person.mitarbeiterNr,
                    )
                    .map((einsatz) => (
                      <Link
                        key={einsatz.einsatzId}
                        href={ziel(einsatz)}
                        title={einsatz.auftrag.beschreibung}
                        className={`block rounded-feld px-2 py-1.5 text-sm transition-colors hover:text-white ${
                          einsatz.erfasstAm
                            ? "bg-gruen-hell text-gruen hover:bg-gruen"
                            : "bg-blau-hell text-blau hover:bg-blau"
                        }`}
                      >
                        <span className="block font-medium tabular-nums">
                          {formatUhrzeit(einsatz)}
                        </span>
                        <span className="line-clamp-2 wrap-anywhere">
                          {einsatz.auftrag.kunde.name}
                        </span>
                        {einsatz.erfasstAm && <span className="block">erfasst</span>}
                      </Link>
                    ))}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
