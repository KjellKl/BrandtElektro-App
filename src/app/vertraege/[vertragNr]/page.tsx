import { Pencil, ReceiptText } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Angabe } from "@/components/anzeige";
import { VertragsstandBadge } from "@/components/vertragsbereich";
import { RechnungsstatusBadge } from "@/components/zahlungsbereich";
import { Zurueck } from "@/components/zurueck";
import { db } from "@/lib/db";
import {
  formatEuro,
  formatRechnungsNr,
  formatTag,
  formatVertragNr,
  leseNummer,
} from "@/lib/format";
import { darf } from "@/lib/rechte";
import { heutigerTag } from "@/lib/rechnungstage";
import { verlangeAnmeldung } from "@/lib/sitzung";
import { abgerechneteJahre, findeVertrag } from "@/lib/vertraege";
import { letzterTag, naechsteAbrechnung } from "@/lib/vertragsregel";

export const metadata: Metadata = { title: "Wartungsvertrag" };

export default async function VertragSeite({
  params,
}: PageProps<"/vertraege/[vertragNr]">) {
  const person = await verlangeAnmeldung("auftraege");
  const nummer = leseNummer((await params).vertragNr);
  const vertrag = nummer && (await findeVertrag(db, nummer));
  if (!vertrag) notFound();
  const { beginn, ende, kunde, rechnungen, vertragNr } = vertrag;
  const heute = heutigerTag();
  const naechste = naechsteAbrechnung(vertrag, abgerechneteJahre(vertrag), heute);
  const faellig = naechste !== null && naechste <= heute;
  const erlaubt = darf(person.rolle, "abrechnen");
  const pruefung = (datum: Date | null) =>
    datum ? formatTag(datum) : <span className="text-tinte-leise">nicht eingetragen</span>;

  return (
    <>
      <div className="mb-4">
        <Zurueck href={`/kunden/${kunde.kundenNr}`} text="Zum Kunden" />
      </div>
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="titel">Wartungsvertrag</h1>
          <p className="mt-2 flex flex-wrap items-center gap-3 text-tinte-leise tabular-nums wrap-anywhere">
            {formatVertragNr(vertragNr)}, {kunde.name}
            <VertragsstandBadge vertrag={vertrag} />
          </p>
        </div>
        {erlaubt && (
          <Link href={`/vertraege/${vertragNr}/bearbeiten`} className="knopf knopf-neben">
            <Pencil aria-hidden className="size-4" />
            Bearbeiten
          </Link>
        )}
      </div>
      <dl className="karte mb-10 grid gap-5 p-5 sm:grid-cols-3 sm:p-8">
        <Angabe name="Jahrespauschale">
          <span className="text-2xl font-semibold">{formatEuro(vertrag.jahrespauschale)}</span>
        </Angabe>
        <Angabe name="Beginn">{formatTag(beginn)}</Angabe>
        <Angabe name="Ende">
          {ende ? formatTag(ende) : <span className="text-tinte-leise">unbefristet</span>}
        </Angabe>
        <Angabe name="Letzte Prüfung Notlicht">
          {pruefung(vertrag.letztePruefungNotlicht)}
        </Angabe>
        <Angabe name="Letzte Prüfung Stromkasten">
          {pruefung(vertrag.letztePruefungStromkasten)}
        </Angabe>
      </dl>

      <h2 className="mb-4 text-2xl font-semibold">Rechnungen</h2>
      <div className="karte">
        <div className="flex flex-wrap items-center justify-between gap-4 px-5 py-4 tabular-nums">
          <p className={faellig ? "font-medium text-fehler" : "text-tinte-leise"}>
            {naechste === null
              ? "Es kommt keine weitere Rechnung."
              : faellig
                ? `Rechnung fällig seit ${formatTag(naechste)}`
                : `Nächste Rechnung ab ${formatTag(naechste)}`}
          </p>
          {faellig && erlaubt && (
            <Link href={`/vertraege/${vertragNr}/rechnung`} className="knopf knopf-haupt">
              <ReceiptText aria-hidden className="size-5" />
              Rechnung vorbereiten
            </Link>
          )}
        </div>
        {rechnungen.length > 0 && (
          <ul className="divide-y divide-linie border-t border-linie">
            {rechnungen.map((rechnung) => (
              <li
                key={rechnung.rechnungsNr}
                className="relative flex flex-wrap items-center justify-between gap-x-6 gap-y-1 px-5 py-4 tabular-nums transition-colors hover:bg-stein/60"
              >
                <div>
                  <p className="flex flex-wrap items-center gap-3">
                    <Link
                      href={`/rechnungen/${rechnung.rechnungsNr}`}
                      className="font-medium after:absolute after:inset-0"
                    >
                      {formatRechnungsNr(rechnung.rechnungsNr)}
                    </Link>
                    <RechnungsstatusBadge status={rechnung.status} />
                  </p>
                  {rechnung.vertragsjahr && (
                    <p className="mt-1 text-sm text-tinte-leise">
                      {formatTag(rechnung.vertragsjahr)} bis{" "}
                      {formatTag(letzterTag(beginn, rechnung.vertragsjahr))}
                    </p>
                  )}
                </div>
                <p>{formatEuro(rechnung.betrag)}</p>
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  );
}
