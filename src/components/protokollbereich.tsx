import { Printer } from "lucide-react";
import Link from "next/link";
import type { findeAuftrag } from "@/lib/auftraege";
import type { ladeErfassung } from "@/lib/erfassung";
import { formatAuftragNr, formatTag } from "@/lib/format";
import type { letzteProtokolle } from "@/lib/protokoll";
import { StatusBadge } from "./anzeige";
import { Defektformular, Protokollformular } from "./protokollformular";

type Einsatz = NonNullable<Awaited<ReturnType<typeof ladeErfassung>>>;

/** Protokoll und Defekte auf der Einsatzseite, nur bei Prüfaufträgen. */
export function Pruefprotokoll({
  einsatz: { einsatzId, auftrag },
  letzte,
  schreibbar,
}: {
  einsatz: Einsatz;
  letzte: Awaited<ReturnType<typeof letzteProtokolle>>;
  schreibbar: boolean;
}) {
  return (
    <>
      <section className="karte p-5 sm:p-8">
        <h2 className="mb-4 text-2xl font-semibold">Protokoll</h2>
        {letzte.map(({ umfang, datum, protokoll, defekte }) => (
          <details key={umfang} open className="mb-6 rounded-feld bg-stein/60 px-4 py-3">
            <summary className="cursor-pointer font-medium tabular-nums">
              Letztes Mal: {umfang}
              {datum && `, ${formatTag(datum)}`}
            </summary>
            <p className="mt-2 wrap-anywhere whitespace-pre-line">{protokoll}</p>
            {defekte.length > 0 && (
              <>
                <p className="mt-3 text-sm text-tinte-leise">Gemeldete Defekte</p>
                <ul className="list-disc pl-5 wrap-anywhere">
                  {defekte.map((defekt, index) => (
                    <li key={index}>{defekt}</li>
                  ))}
                </ul>
              </>
            )}
          </details>
        ))}
        {schreibbar ? (
          <Protokollformular einsatzId={einsatzId} protokoll={auftrag.protokoll ?? ""} />
        ) : auftrag.protokoll ? (
          <p className="wrap-anywhere whitespace-pre-line">{auftrag.protokoll}</p>
        ) : (
          <p className="text-tinte-leise">
            {auftrag.status === "eingeplant"
              ? "Das Protokoll lässt sich ab dem Tag des Einsatzes schreiben."
              : "Für diese Prüfung gibt es kein Protokoll."}
          </p>
        )}
      </section>
      {(schreibbar || auftrag.reparaturen.length > 0) && (
        <section className="karte p-5 sm:p-8">
          <h2 className="mb-4 text-2xl font-semibold">Defekte</h2>
          {auftrag.reparaturen.length > 0 && (
            <ul className="mb-6 divide-y divide-linie border-y border-linie last:mb-0">
              {auftrag.reparaturen.map(({ auftragNr, beschreibung }) => (
                <li key={auftragNr} className="py-3 wrap-anywhere">
                  <p className="whitespace-pre-line">{beschreibung}</p>
                  <p className="text-sm text-tinte-leise tabular-nums">
                    Reparaturauftrag {formatAuftragNr(auftragNr)}
                  </p>
                </li>
              ))}
            </ul>
          )}
          {schreibbar && (
            <>
              <p className="mb-4 max-w-prose text-tinte-leise">
                Aus jeder Meldung wird ein eigener Reparaturauftrag. Das Büro
                kümmert sich um Kosten und Termin.
              </p>
              <Defektformular einsatzId={einsatzId} />
            </>
          )}
        </section>
      )}
    </>
  );
}

type Auftrag = NonNullable<Awaited<ReturnType<typeof findeAuftrag>>>;

/** Reparaturaufträge aus einer Prüfung, im Auftrag und im Vertrag. */
export function Reparaturliste({ reparaturen }: Pick<Auftrag, "reparaturen">) {
  return (
    <ul className="divide-y divide-linie border-t border-linie">
      {reparaturen.map(({ auftragNr, beschreibung, status }) => (
        <li
          key={auftragNr}
          className="relative flex flex-wrap items-center justify-between gap-x-6 gap-y-1 px-5 py-4 transition-colors hover:bg-stein/60"
        >
          <div className="min-w-0 wrap-anywhere">
            <Link
              href={`/auftraege/${auftragNr}`}
              className="font-medium tabular-nums after:absolute after:inset-0"
            >
              Reparatur {formatAuftragNr(auftragNr)}
            </Link>
            <p className="line-clamp-2 text-sm text-tinte-leise">{beschreibung}</p>
          </div>
          <StatusBadge status={status} />
        </li>
      ))}
    </ul>
  );
}

/** Protokoll im Prüfauftrag, für Büro, Planung und Inhaber. */
export function Protokollbereich({ auftrag }: { auftrag: Auftrag }) {
  const { auftragNr, protokoll, reparaturen, status } = auftrag;
  return (
    <section className="mt-10">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-2xl font-semibold">Protokoll</h2>
        {protokoll && status === "erledigt" && (
          <Link href={`/auftraege/${auftragNr}/protokoll`} className="knopf knopf-neben">
            <Printer aria-hidden className="size-5" />
            Ansehen und drucken
          </Link>
        )}
      </div>
      <div className="karte">
        {protokoll ? (
          <p className="max-w-prose px-5 py-4 wrap-anywhere whitespace-pre-line">{protokoll}</p>
        ) : (
          <p className="px-5 py-4 text-tinte-leise">
            {status === "erledigt"
              ? "Für diese Prüfung gibt es kein Protokoll."
              : "Der Monteur schreibt es beim Einsatz."}
          </p>
        )}
        {reparaturen.length > 0 && <Reparaturliste reparaturen={reparaturen} />}
      </div>
    </section>
  );
}
