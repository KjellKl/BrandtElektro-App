import Link from "next/link";
import { formatTag } from "@/lib/format";
import type { faelligePruefungen } from "@/lib/pruefungen";
import { heutigerTag } from "@/lib/rechnungstage";

type Pruefungen = Awaited<ReturnType<typeof faelligePruefungen>>;

/** Fälligkeit einer Prüfung. Überfälliges steht in Rot. */
export function Prueffaelligkeit({ faelligAm }: { faelligAm: Date }) {
  const ueberfaellig = faelligAm < heutigerTag();
  return (
    <span className={ueberfaellig ? "font-medium text-fehler" : undefined}>
      {ueberfaellig ? "überfällig seit" : "fällig am"} {formatTag(faelligAm)}
    </span>
  );
}

/** Erinnerung für Büro, Planung und Inhaber: Hier fehlt noch ein Prüftermin. */
export function FaelligePruefungen({ vertraege }: { vertraege: Pruefungen }) {
  if (vertraege.length === 0) return null;
  return (
    <section className="mb-10">
      <h2 className="mb-4 text-2xl font-semibold">Fällige Prüfungen</h2>
      <ul className="karte divide-y divide-linie">
        {vertraege.map(({ vertragNr, kunde, pruefungen }) => (
          <li
            key={vertragNr}
            className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 px-5 py-4"
          >
            <div className="min-w-0 wrap-anywhere">
              <Link href={`/vertraege/${vertragNr}`} className="font-medium hover:underline">
                {kunde.name}
              </Link>
              {pruefungen.map(({ art, name, faelligAm }) => (
                <p key={art} className="text-sm tabular-nums">
                  {name} <Prueffaelligkeit faelligAm={faelligAm} />
                </p>
              ))}
            </div>
            <Link
              href={`/vertraege/${vertragNr}/pruefauftrag`}
              className="knopf knopf-neben"
            >
              Prüfauftrag anlegen
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
