import { ChevronLeft, CircleCheck, Clock } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { StatusBadge } from "@/components/anzeige";
import {
  ErledigtKnopf,
  MaterialHinzufuegen,
  Materialzeile,
  Stundenformular,
} from "@/components/erfassung";
import { Meldung } from "@/components/felder";
import { Pruefprotokoll } from "@/components/protokollbereich";
import { db } from "@/lib/db";
import { formatUhrzeit } from "@/lib/einsatzregeln";
import { darfErledigen, GESPERRT, ladeErfassung } from "@/lib/erfassung";
import {
  formatTag,
  formatZahl,
  heute,
  leseNummer,
  tagAlsText,
} from "@/lib/format";
import { materialZurAuswahl } from "@/lib/material";
import { letzteProtokolle } from "@/lib/protokoll";
import { istPruefauftrag } from "@/lib/pruefregel";
import { verlangeAnmeldung } from "@/lib/sitzung";
import { formatWochentag } from "@/lib/woche";

export const metadata: Metadata = { title: "Einsatz" };

export default async function EinsatzSeite({
  params,
}: PageProps<"/einsatz/[einsatzId]">) {
  const person = await verlangeAnmeldung();
  const nummer = leseNummer((await params).einsatzId);
  const einsatz = nummer && (await ladeErfassung(db, nummer, person));
  if (!einsatz) notFound();

  const { einsatzId, auftrag, verbrauch } = einsatz;
  const eingeplant = auftrag.status === "eingeplant";
  const offen = eingeplant && !einsatz.gesperrt;
  const tag = tagAlsText(einsatz.datum);
  const eigener = einsatz.mitarbeiterNr === person.mitarbeiterNr;
  const allesErfasst = auftrag.einsaetze.every((e) => e.erfasstAm);
  const pruefung = istPruefauftrag(auftrag);
  const protokollFehlt = pruefung && !auftrag.protokoll;

  return (
    <div className="max-w-3xl">
      <Link
        href={`/plan?tag=${tag}`}
        className="mb-4 inline-flex min-h-11 items-center gap-1 font-medium text-kupfer-dunkel hover:underline"
      >
        <ChevronLeft aria-hidden className="size-5" />
        {eigener ? "Meine Woche" : "Plan"}
      </Link>
      <div className="mb-6 flex flex-wrap items-center gap-4">
        <h1 className="titel">{auftrag.auftragsart}</h1>
        <StatusBadge status={auftrag.status} />
      </div>

      <div className="space-y-6">
        {eingeplant && einsatz.gesperrt && <Meldung text={GESPERRT} />}
        <section className="karte space-y-4 p-5 wrap-anywhere sm:p-8">
          <p className="text-lg font-medium tabular-nums">
            {formatWochentag(einsatz.datum)}, {formatTag(einsatz.datum)},{" "}
            {formatUhrzeit(einsatz)} Uhr
            {!eigener && (
              <span className="block text-base font-normal text-tinte-leise">
                Einsatz von {einsatz.mitarbeiter.name}
              </span>
            )}
          </p>
          <div>
            <p className="font-medium">{auftrag.kunde.name}</p>
            <p>{auftrag.kunde.adresse}</p>
          </div>
          <p className="whitespace-pre-line">{auftrag.beschreibung}</p>
        </section>

        <section className="karte p-5 sm:p-8">
          <h2 className="mb-4 text-2xl font-semibold">Stunden</h2>
          {!offen ? (
            <p className="tabular-nums">
              {formatZahl(einsatz.stunden)} Stunden
              {!einsatz.erfasstAm && " geplant"}
            </p>
          ) : tag > heute() ? (
            <p className="text-tinte-leise">
              Der Einsatz liegt noch vor {eigener ? "dir" : "der Person"}. Die
              Stunden lassen sich ab dem {formatTag(einsatz.datum)} eintragen.
            </p>
          ) : (
            <Stundenformular
              einsatzId={einsatzId}
              beginn={einsatz.beginn}
              stunden={einsatz.stunden}
              erfasst={Boolean(einsatz.erfasstAm)}
            />
          )}
        </section>

        <section className="karte p-5 sm:p-8">
          <h2 className="mb-4 text-2xl font-semibold">Verbautes Material</h2>
          {verbrauch.length > 0 ? (
            <ul className="mb-6 divide-y divide-linie border-y border-linie">
              {verbrauch.map((posten) => (
                <Materialzeile
                  key={posten.verbrauchId}
                  einsatzId={einsatzId}
                  posten={posten}
                  aenderbar={offen}
                />
              ))}
            </ul>
          ) : (
            <p className="mb-6 text-tinte-leise">Noch nichts erfasst.</p>
          )}
          {offen && (
            <MaterialHinzufuegen
              einsatzId={einsatzId}
              auswahl={await materialZurAuswahl(db)}
            />
          )}
        </section>

        {pruefung && (
          <Pruefprotokoll
            einsatz={einsatz}
            letzte={eingeplant ? await letzteProtokolle(db, auftrag.auftragNr) : []}
            schreibbar={offen && tag <= heute()}
          />
        )}

        <section className="karte p-5 sm:p-8">
          <h2 className="mb-4 text-2xl font-semibold">Abschluss</h2>
          <ul className="mb-6 space-y-2">
            {auftrag.einsaetze.map((e) => (
              <li key={e.einsatzId} className="flex items-start gap-2.5">
                {e.erfasstAm ? (
                  <CircleCheck aria-hidden className="mt-0.5 size-5 shrink-0 text-gruen" />
                ) : (
                  <Clock aria-hidden className="mt-0.5 size-5 shrink-0 text-tinte-leise" />
                )}
                <span className="min-w-0 tabular-nums wrap-anywhere">
                  {e.mitarbeiter.name}, {formatTag(e.datum)}:{" "}
                  {e.erfasstAm ? "Stunden erfasst" : "Stunden fehlen noch"}
                </span>
              </li>
            ))}
            {pruefung && (
              <li className="flex items-start gap-2.5">
                {protokollFehlt ? (
                  <Clock aria-hidden className="mt-0.5 size-5 shrink-0 text-tinte-leise" />
                ) : (
                  <CircleCheck aria-hidden className="mt-0.5 size-5 shrink-0 text-gruen" />
                )}
                {protokollFehlt ? "Protokoll fehlt noch" : "Protokoll geschrieben"}
              </li>
            )}
          </ul>
          {!eingeplant ? (
            <p className="font-medium text-gruen">
              Dieser Auftrag ist {auftrag.status}.
            </p>
          ) : !offen ? (
            <p className="text-tinte-leise">Erst muss die Arbeit freigegeben sein.</p>
          ) : !darfErledigen(person) ? (
            <p className="text-tinte-leise">
              Ein Geselle oder Meister schließt den Auftrag ab.
            </p>
          ) : allesErfasst && !protokollFehlt ? (
            <ErledigtKnopf einsatzId={einsatzId} />
          ) : (
            <p className="text-tinte-leise">
              Der Auftrag lässt sich abschließen, sobald alle Stunden
              {pruefung && " und das Protokoll"} da sind.
            </p>
          )}
        </section>
      </div>
    </div>
  );
}
