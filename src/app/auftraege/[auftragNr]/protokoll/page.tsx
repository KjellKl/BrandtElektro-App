import { CircleAlert } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DruckenKnopf } from "@/components/angebot";
import { Hinweis } from "@/components/anzeige";
import { Druckblatt } from "@/components/druckblatt";
import { Zurueck } from "@/components/zurueck";
import { findeAuftrag } from "@/lib/auftraege";
import { db } from "@/lib/db";
import { ladeEinsaetze } from "@/lib/einsaetze";
import { formatAuftragNr, formatTag, formatVertragNr, leseNummer } from "@/lib/format";
import { istPruefauftrag, pruefumfang } from "@/lib/pruefregel";
import { verlangeAnmeldung } from "@/lib/sitzung";

export const metadata: Metadata = { title: "Prüfprotokoll" };

/** Druckansicht für den Kunden, ohne Preise. Gibt es erst, wenn die Prüfung erledigt ist. */
export default async function ProtokollSeite({
  params,
}: PageProps<"/auftraege/[auftragNr]/protokoll">) {
  await verlangeAnmeldung("auftraege");
  const nummer = leseNummer((await params).auftragNr);
  const auftrag = nummer && (await findeAuftrag(db, nummer));
  if (!auftrag || !istPruefauftrag(auftrag)) notFound();
  const { auftragNr, kunde, protokoll, reparaturen, status, vertragNr } = auftrag;
  const zurueck = <Zurueck href={`/auftraege/${auftragNr}`} text="Zum Auftrag" />;

  if (!protokoll || status !== "erledigt") {
    return (
      <Hinweis Icon={CircleAlert} titel="Noch kein fertiges Protokoll">
        <p>Drucken lässt es sich, sobald die Prüfung erledigt ist.</p>
        {zurueck}
      </Hinweis>
    );
  }

  const einsaetze = await ladeEinsaetze(db, { auftragNr });
  const tage = [...new Set(einsaetze.map(({ datum }) => formatTag(datum)))];
  const pruefer = [...new Set(einsaetze.map(({ mitarbeiter }) => mitarbeiter.name))];
  return (
    <>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4 print:hidden">
        {zurueck}
        <DruckenKnopf />
      </div>
      <Druckblatt
        empfaenger={kunde}
        angaben={[
          ["Geprüft am", tage.join(", ")],
          ["Auftrag", formatAuftragNr(auftragNr)],
          ...(vertragNr
            ? [["Vertrag", formatVertragNr(vertragNr)] satisfies [string, string]]
            : []),
        ]}
        titel="Prüfprotokoll"
      >
        <dl className="mt-8 grid grid-cols-[auto_1fr] gap-x-6 gap-y-1">
          <dt className="text-tinte-leise">Umfang</dt>
          <dd>{pruefumfang(auftrag)}</dd>
          <dt className="text-tinte-leise">Geprüft von</dt>
          <dd>{pruefer.join(", ")}</dd>
        </dl>
        <p className="mt-8 whitespace-pre-line">{protokoll}</p>
        <h2 className="mt-10 text-lg font-semibold">Festgestellte Defekte</h2>
        {reparaturen.length > 0 ? (
          <ul className="mt-2 divide-y divide-linie border-y border-linie">
            {reparaturen.map((reparatur) => (
              <li
                key={reparatur.auftragNr}
                className="flex break-inside-avoid justify-between gap-6 py-3"
              >
                <span className="whitespace-pre-line">{reparatur.beschreibung}</span>
                <span className="shrink-0 text-tinte-leise tabular-nums">
                  Reparatur {formatAuftragNr(reparatur.auftragNr)}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-2">Es sind keine Defekte aufgefallen.</p>
        )}
      </Druckblatt>
    </>
  );
}
