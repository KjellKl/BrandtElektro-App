import { ClipboardCheck } from "lucide-react";
import Link from "next/link";
import { formatAuftragNr, formatTag } from "@/lib/format";
import { ohneAuftrag, pruefstand, stehtAn } from "@/lib/pruefregel";
import { heutigerTag } from "@/lib/rechnungstage";
import type { findeVertrag } from "@/lib/vertraege";
import { StatusBadge } from "./anzeige";
import { Prueffaelligkeit } from "./faellige-pruefungen";
import { Reparaturliste } from "./protokollbereich";

type Vertrag = NonNullable<Awaited<ReturnType<typeof findeVertrag>>>;

/** Prüfungen im Vertrag: wann zuletzt, wann wieder und die Aufträge dazu. */
export function Pruefbereich({ vertrag }: { vertrag: Vertrag }) {
  const offen = ohneAuftrag(vertrag);
  const eilt = offen.some((pruefung) => stehtAn(pruefung, heutigerTag()));
  return (
    <section className="mb-10">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-2xl font-semibold">Prüfungen</h2>
        {offen.length > 0 && (
          <Link
            href={`/vertraege/${vertrag.vertragNr}/pruefauftrag`}
            className={`knopf ${eilt ? "knopf-haupt" : "knopf-neben"}`}
          >
            <ClipboardCheck aria-hidden className="size-5" />
            Prüfauftrag anlegen
          </Link>
        )}
      </div>
      <div className="karte">
        <dl className="grid gap-5 p-5 sm:grid-cols-2 sm:p-8">
          {pruefstand(vertrag).map(({ art, name, zuletzt, faelligAm, auftragNr }) => (
            <div key={art} className="tabular-nums">
              <dt className="font-medium">{name}</dt>
              <dd className="mt-1">
                {auftragNr ? (
                  <>
                    Prüfauftrag{" "}
                    <Link href={`/auftraege/${auftragNr}`} className="textlink">
                      {formatAuftragNr(auftragNr)}
                    </Link>{" "}
                    ist angelegt
                  </>
                ) : faelligAm ? (
                  <Prueffaelligkeit faelligAm={faelligAm} />
                ) : (
                  "keine weitere, der Vertrag endet vorher"
                )}
              </dd>
              <dd className="text-sm text-tinte-leise">
                {zuletzt ? `zuletzt am ${formatTag(zuletzt)}` : "letzte Prüfung nicht bekannt"}
              </dd>
            </div>
          ))}
        </dl>
        {vertrag.auftraege.length > 0 && (
          <ul className="divide-y divide-linie border-t border-linie">
            {vertrag.auftraege.map((auftrag) => (
              <li key={auftrag.auftragNr}>
                <div className="relative flex flex-wrap items-center justify-between gap-x-6 gap-y-1 px-5 py-4 transition-colors hover:bg-stein/60">
                  <div className="min-w-0 wrap-anywhere">
                    <Link
                      href={`/auftraege/${auftrag.auftragNr}`}
                      className="font-medium tabular-nums after:absolute after:inset-0"
                    >
                      {formatAuftragNr(auftrag.auftragNr)}
                    </Link>
                    <p className="text-sm text-tinte-leise">{auftrag.beschreibung}</p>
                  </div>
                  <StatusBadge status={auftrag.status} />
                </div>
                {auftrag.reparaturen.length > 0 && (
                  <div className="pl-5">
                    <Reparaturliste reparaturen={auftrag.reparaturen} />
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
