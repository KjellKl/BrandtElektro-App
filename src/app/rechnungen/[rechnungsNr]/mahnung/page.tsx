import { CircleAlert, CircleCheck } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DruckenKnopf } from "@/components/angebot";
import { Hinweis } from "@/components/anzeige";
import { Druckblatt } from "@/components/druckblatt";
import { SchrittKnopf } from "@/components/zahlung";
import { Zurueck } from "@/components/zurueck";
import { db } from "@/lib/db";
import {
  formatEuro,
  formatRechnungsNr,
  formatTag,
  leseNummer,
} from "@/lib/format";
import { istFaellig, MAHNFRIST, naechsterSchritt } from "@/lib/mahnregel";
import { findeRechnung, herkunft } from "@/lib/rechnungen";
import { darf } from "@/lib/rechte";
import { heutigerTag } from "@/lib/rechnungstage";
import { verlangeAnmeldung } from "@/lib/sitzung";
import { plusTage } from "@/lib/woche";

export const metadata: Metadata = { title: "Mahnung" };

/** Druckansicht einer fälligen oder schon verschickten Mahnung, gewählt über ?stufe=1 oder 2. */
export default async function MahnungSeite({
  params,
  searchParams,
}: PageProps<"/rechnungen/[rechnungsNr]/mahnung">) {
  const person = await verlangeAnmeldung("auftraege");
  const nummer = leseNummer((await params).rechnungsNr);
  const rechnung = nummer && (await findeRechnung(db, { rechnungsNr: nummer }));
  if (!rechnung) notFound();

  const zweite = (await searchParams).stufe === "2";
  const schritt = zweite ? "Mahnung2" : "Mahnung1";
  const verschicktAm = zweite ? rechnung.mahnung2Am : rechnung.mahnung1Am;
  const heute = heutigerTag();
  const faellig =
    naechsterSchritt(rechnung)?.schritt === schritt && istFaellig(rechnung, heute);

  const zurueck = (
    <Zurueck href={`/rechnungen/${rechnung.rechnungsNr}`} text="Zur Rechnung" />
  );
  const { art, nummer: vorgang } = herkunft(rechnung);
  if (!verschicktAm && !faellig) {
    return (
      <Hinweis Icon={CircleAlert} titel="Keine Mahnung fällig">
        <p>
          {rechnung.bezahltAm
            ? "Die Rechnung ist bezahlt."
            : "Diese Mahnung ist noch nicht an der Reihe."}
        </p>
        {zurueck}
      </Hinweis>
    );
  }

  const datum = verschicktAm ?? heute;
  const frist = formatTag(plusTage(datum, MAHNFRIST));
  const bezug = `Rechnung ${formatRechnungsNr(rechnung.rechnungsNr)} vom ${formatTag(rechnung.rechnungsdatum)}`;

  return (
    <>
      <div className="mb-6 max-w-3xl space-y-4 print:hidden">
        {zurueck}
        {verschicktAm && (
          <p className="flex items-center gap-2.5 rounded-karte bg-gruen-hell px-5 py-3 font-medium text-gruen">
            <CircleCheck aria-hidden className="size-5 shrink-0" />
            Verschickt am {formatTag(verschicktAm)}
          </p>
        )}
        {!verschicktAm && darf(person.rolle, "abrechnen") && (
          <p className="max-w-prose text-tinte-leise">
            Prüf zuerst, ob das Geld inzwischen da ist. Druck die Mahnung dann
            aus und bestätige, sobald sie verschickt ist.
          </p>
        )}
        <div className="flex flex-wrap items-start gap-3">
          <DruckenKnopf />
          {!verschicktAm && darf(person.rolle, "abrechnen") && (
            <SchrittKnopf rechnungsNr={rechnung.rechnungsNr} schritt={schritt} />
          )}
        </div>
      </div>
      <Druckblatt
        empfaenger={{ name: rechnung.kundenname, adresse: rechnung.kundenadresse }}
        angaben={[
          ["Datum", formatTag(datum)],
          ["Rechnung", formatRechnungsNr(rechnung.rechnungsNr)],
          [art, vorgang],
        ]}
        titel={zweite ? "2. Mahnung" : "1. Mahnung"}
      >
        <div className="mt-8 max-w-prose space-y-5 tabular-nums">
          <p>Guten Tag,</p>
          {zweite ? (
            <p>
              trotz unserer Mahnung
              {rechnung.mahnung1Am && ` vom ${formatTag(rechnung.mahnung1Am)}`} ist
              die {bezug} noch nicht bezahlt.
            </p>
          ) : (
            <p>
              unsere {bezug} war am {formatTag(rechnung.faelligAm)} fällig. Bisher
              haben wir keine Zahlung erhalten.
            </p>
          )}
          <p className="flex justify-between gap-6 border-y border-tinte py-4 text-xl font-semibold">
            <span>Offener Betrag</span>
            <span>{formatEuro(rechnung.betrag)}</span>
          </p>
          <p>Bitte zahlen Sie den Betrag bis zum {frist}.</p>
          {zweite && (
            <p>Geht bis dahin kein Geld ein, geben wir den Fall an einen Anwalt.</p>
          )}
          <p>
            Haben Sie inzwischen bezahlt, betrachten Sie dieses Schreiben bitte
            als erledigt.
          </p>
          <p className="pt-4">
            Mit freundlichen Grüßen
            <br />
            Elektro Brandt & Söhne
          </p>
        </div>
      </Druckblatt>
    </>
  );
}
