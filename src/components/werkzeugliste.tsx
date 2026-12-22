import Link from "next/link";
import { formatTag, formatWerkzeugNr } from "@/lib/format";
import type { Werkzeug } from "@/lib/werkzeug";
import { Werkzeugknopf } from "./werkzeugknopf";

function Platz({ werkzeug, ich }: { werkzeug: Werkzeug; ich: number }) {
  const { standort, mitarbeiter, mitarbeiterNr, entnommenAm } = werkzeug;
  return (
    <>
      <span
        className={`inline-block rounded-feld px-2 py-0.5 text-sm font-medium ${
          standort === "Bus" ? "bg-blau-hell text-blau" : "bg-gruen-hell text-gruen"
        }`}
      >
        {standort}
      </span>
      {mitarbeiter && (
        <span className="mt-1 block text-sm tabular-nums">
          {mitarbeiterNr === ich ? "bei dir" : `bei ${mitarbeiter.name}`}
          {entnommenAm && (
            <span className="text-tinte-leise"> seit {formatTag(entnommenAm)}</span>
          )}
        </span>
      )}
    </>
  );
}

export function Werkzeugliste({
  werkzeug,
  ich,
  aenderbar,
}: {
  werkzeug: Werkzeug[];
  ich: number;
  aenderbar: boolean;
}) {
  return (
    <div className="karte overflow-hidden">
      <table className="w-full">
        <thead className="border-b border-linie">
          <tr>
            <th className="kopfzelle hidden sm:table-cell">Nummer</th>
            <th className="kopfzelle">Werkzeug</th>
            <th className="kopfzelle hidden sm:table-cell">Standort</th>
            <th className="kopfzelle">
              <span className="sr-only">Aktion</span>
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-linie">
          {werkzeug.map((eintrag) => {
            const { werkzeugNr, bezeichnung, mitarbeiterNr } = eintrag;
            const nummer = formatWerkzeugNr(werkzeugNr);
            return (
              <tr key={werkzeugNr} className="align-top transition-colors hover:bg-stein/60">
                <td className="hidden px-5 py-4 text-tinte-leise tabular-nums sm:table-cell">
                  {nummer}
                </td>
                <td className="py-4 pr-2 pl-5 hyphens-auto wrap-anywhere sm:pr-5">
                  {aenderbar ? (
                    <Link href={`/werkzeug/${werkzeugNr}`} className="textlink">
                      {bezeichnung}
                    </Link>
                  ) : (
                    <span className="font-medium">{bezeichnung}</span>
                  )}
                  <div className="sm:hidden">
                    <p className="mb-1.5 text-sm text-tinte-leise tabular-nums">{nummer}</p>
                    <Platz werkzeug={eintrag} ich={ich} />
                  </div>
                </td>
                <td className="hidden px-5 py-4 wrap-anywhere sm:table-cell">
                  <Platz werkzeug={eintrag} ich={ich} />
                </td>
                <td className="py-3 pr-5 text-right">
                  <Werkzeugknopf
                    werkzeugNr={werkzeugNr}
                    bezeichnung={bezeichnung}
                    bei={mitarbeiterNr}
                    ich={ich}
                  />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
