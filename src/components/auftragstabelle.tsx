import Link from "next/link";
import type { sucheAuftraege } from "@/lib/auftraege";
import { formatAuftragNr, formatTag } from "@/lib/format";
import { Faelligkeit, StatusBadge } from "./anzeige";

type Auftraege = Awaited<ReturnType<typeof sucheAuftraege>>;

export function Auftragstabelle({
  auftraege,
  mitKunde = true,
}: {
  auftraege: Auftraege;
  mitKunde?: boolean;
}) {
  return (
    <>
      <div className="karte hidden overflow-hidden lg:block">
        <table className="w-full">
          <thead className="border-b border-linie">
            <tr>
              <th className="kopfzelle">Nummer</th>
              <th className="kopfzelle">Auftrag</th>
              {mitKunde && <th className="kopfzelle">Kunde</th>}
              <th className="kopfzelle">Status</th>
              <th className="kopfzelle text-right">Eingang</th>
              <th className="kopfzelle text-right">Fällig</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-linie">
            {auftraege.map((auftrag) => (
              <tr
                key={auftrag.auftragNr}
                className="relative align-top transition-colors hover:bg-stein/60"
              >
                <td className="px-5 py-4 whitespace-nowrap text-tinte-leise tabular-nums">
                  {formatAuftragNr(auftrag.auftragNr)}
                </td>
                <td className="max-w-md px-5 py-4">
                  <Link
                    href={`/auftraege/${auftrag.auftragNr}`}
                    className="line-clamp-2 font-medium wrap-anywhere after:absolute after:inset-0"
                  >
                    {auftrag.beschreibung}
                  </Link>
                  <span className="text-sm text-tinte-leise">
                    {auftrag.auftragsart}
                  </span>
                </td>
                {mitKunde && (
                  <td className="max-w-56 px-5 py-4 wrap-anywhere">
                    {auftrag.kunde.name}
                  </td>
                )}
                <td className="px-5 py-4">
                  <StatusBadge status={auftrag.status} />
                </td>
                <td className="px-5 py-4 text-right tabular-nums">
                  {formatTag(auftrag.eingegangenAm)}
                </td>
                <td className="px-5 py-4 text-right tabular-nums">
                  <Faelligkeit {...auftrag} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ul className="karte divide-y divide-linie lg:hidden">
        {auftraege.map((auftrag) => (
          <li key={auftrag.auftragNr} className="relative space-y-2 p-4">
            <div className="flex items-center justify-between gap-4 text-sm">
              <span className="text-tinte-leise tabular-nums">
                {formatAuftragNr(auftrag.auftragNr)}, {auftrag.auftragsart}
              </span>
              <StatusBadge status={auftrag.status} />
            </div>
            <Link
              href={`/auftraege/${auftrag.auftragNr}`}
              className="line-clamp-2 font-medium wrap-anywhere after:absolute after:inset-0"
            >
              {auftrag.beschreibung}
            </Link>
            {mitKunde && <p className="wrap-anywhere">{auftrag.kunde.name}</p>}
            <dl className="flex gap-8 text-sm tabular-nums">
              <div>
                <dt className="text-tinte-leise">Eingang</dt>
                <dd>{formatTag(auftrag.eingegangenAm)}</dd>
              </div>
              <div>
                <dt className="text-tinte-leise">Fällig</dt>
                <dd>
                  <Faelligkeit {...auftrag} />
                </dd>
              </div>
            </dl>
          </li>
        ))}
      </ul>
    </>
  );
}
