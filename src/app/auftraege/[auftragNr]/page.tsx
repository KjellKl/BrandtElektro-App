import { CalendarPlus, CircleCheck, Pencil } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Angebotsbereich } from "@/components/angebotsbereich";
import { Angabe, Faelligkeit, StatusBadge } from "@/components/anzeige";
import { Einsatzliste } from "@/components/einsatzliste";
import { WiederOeffnenKnopf } from "@/components/erfassung";
import { Protokollbereich } from "@/components/protokollbereich";
import { Rechnungsbereich } from "@/components/rechnung";
import { istAngebotOffen, pruefeFreigabe } from "@/lib/angebotsregel";
import { findeAuftrag } from "@/lib/auftraege";
import { db } from "@/lib/db";
import { istPlanbar, ladeEinsaetze, nachTeams } from "@/lib/einsaetze";
import { ladeVerbrauch } from "@/lib/erfassung";
import {
  formatAuftragNr,
  formatEuro,
  formatKundenNr,
  formatMoment,
  formatTag,
  formatVertragNr,
  formatZahl,
  formatZeitpunkt,
  leseNummer,
} from "@/lib/format";
import { istPruefauftrag } from "@/lib/pruefregel";
import { ladeLeistung } from "@/lib/rechnungen";
import { berechneRabatt } from "@/lib/rechnungsregel";
import { darf } from "@/lib/rechte";
import { verlangeAnmeldung } from "@/lib/sitzung";

export async function generateMetadata({
  params,
}: PageProps<"/auftraege/[auftragNr]">): Promise<Metadata> {
  const nummer = leseNummer((await params).auftragNr);
  return { title: nummer ? `Auftrag ${formatAuftragNr(nummer)}` : "Auftrag" };
}

export default async function AuftragSeite({
  params,
  searchParams,
}: PageProps<"/auftraege/[auftragNr]">) {
  const person = await verlangeAnmeldung("auftraege");
  const nummer = leseNummer((await params).auftragNr);
  const auftrag = nummer && (await findeAuftrag(db, nummer));
  if (!auftrag) notFound();
  const { kunde } = auftrag;
  const verbrauch = await ladeVerbrauch(db, auftrag.auftragNr);
  const einsaetze = nachTeams(
    await ladeEinsaetze(db, { auftragNr: auftrag.auftragNr }),
  );
  const pruefauftrag = istPruefauftrag(auftrag);
  const rabattOffen =
    !pruefauftrag &&
    auftrag.status === "erledigt" &&
    berechneRabatt(await ladeLeistung(db, auftrag.auftragNr))?.entscheidung === null;
  const planbar =
    darf(person.rolle, "planen") &&
    istAngebotOffen(auftrag.status) &&
    pruefeFreigabe(auftrag) === "frei";

  return (
    <>
      {(await searchParams).gespeichert === "1" && (
        <p
          role="status"
          className="mb-6 flex items-center gap-2.5 rounded-karte bg-gruen-hell px-5 py-3 font-medium text-gruen"
        >
          <CircleCheck aria-hidden className="size-5" />
          Auftrag gespeichert
        </p>
      )}
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-wrap items-center gap-4">
          <h1 className="titel tabular-nums">
            {formatAuftragNr(auftrag.auftragNr)}
          </h1>
          <StatusBadge status={auftrag.status} />
        </div>
        <div className="flex flex-wrap gap-3">
          {auftrag.status !== "abgerechnet" && (
            <Link
              href={`/auftraege/${auftrag.auftragNr}/bearbeiten`}
              className="knopf knopf-neben"
            >
              <Pencil aria-hidden className="size-4" />
              Bearbeiten
            </Link>
          )}
          {auftrag.status === "erledigt" && darf(person.rolle, "planen") && (
            <WiederOeffnenKnopf auftragNr={auftrag.auftragNr} />
          )}
          {planbar && (
            <Link
              href={`/plan/neu?auftrag=${auftrag.auftragNr}`}
              className="knopf knopf-haupt"
            >
              <CalendarPlus aria-hidden className="size-5" />
              Einplanen
            </Link>
          )}
        </div>
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-[2fr_1fr]">
        <section className="karte p-5 sm:p-8">
          <h2 className="mb-3 text-2xl font-semibold">{auftrag.auftragsart}</h2>
          <p className="max-w-prose text-lg wrap-anywhere whitespace-pre-line">
            {auftrag.beschreibung}
          </p>
          <dl className="mt-8 grid gap-5 border-t border-linie pt-6 sm:grid-cols-2 xl:grid-cols-4">
            <Angabe name="Eingegangen am">
              {formatTag(auftrag.eingegangenAm)}
            </Angabe>
            <Angabe name="Fällig am">
              <Faelligkeit {...auftrag} />
            </Angabe>
            <Angabe name="Termin">
              {auftrag.termin ? (
                formatZeitpunkt(auftrag.termin)
              ) : (
                <span className="text-tinte-leise">noch keiner</span>
              )}
            </Angabe>
            <Angabe name="Geschätzte Kosten">
              {pruefauftrag ? (
                "in der Pauschale enthalten"
              ) : auftrag.geschaetzteKosten === null ? (
                <span className="text-tinte-leise">noch offen</span>
              ) : (
                formatEuro(auftrag.geschaetzteKosten)
              )}
            </Angabe>
          </dl>
        </section>

        <section className="karte p-5 sm:p-8">
          <h2 className="mb-3 text-2xl font-semibold">Kunde</h2>
          <Link
            href={`/kunden/${kunde.kundenNr}`}
            className="textlink wrap-anywhere"
          >
            {kunde.name}
          </Link>
          <p className="mt-1 wrap-anywhere">{kunde.adresse}</p>
          <p className="mt-3 text-sm text-tinte-leise tabular-nums">
            {formatKundenNr(kunde.kundenNr)}, {kunde.kundentyp}
            {kunde.stammkunde && ", Stammkunde"}
          </p>
          {auftrag.vertragNr && (
            <p className="mt-3">
              Wartungsvertrag{" "}
              <Link
                href={`/vertraege/${auftrag.vertragNr}`}
                className="textlink tabular-nums"
              >
                {formatVertragNr(auftrag.vertragNr)}
              </Link>
            </p>
          )}
          {auftrag.ausPruefungNr && (
            <p className="mt-1">
              Aufgefallen bei Prüfung{" "}
              <Link
                href={`/auftraege/${auftrag.ausPruefungNr}`}
                className="textlink tabular-nums"
              >
                {formatAuftragNr(auftrag.ausPruefungNr)}
              </Link>
            </p>
          )}
        </section>
      </div>

      {pruefauftrag ? (
        <>
          <Protokollbereich auftrag={auftrag} />
          <section className="mt-10">
            <h2 className="mb-4 text-2xl font-semibold">Rechnung</h2>
            <p className="karte px-5 py-4 text-tinte-leise">
              Durch die Jahrespauschale bezahlt. Der Auftrag bekommt keine eigene
              Rechnung.
            </p>
          </section>
        </>
      ) : (
        <>
          <Angebotsbereich auftrag={auftrag} rolle={person.rolle} />
          <Rechnungsbereich
            auftrag={auftrag}
            rabattOffen={rabattOffen}
            rolle={person.rolle}
          />
        </>
      )}

      {einsaetze.length > 0 && (
        <section className="mt-10">
          <h2 className="mb-4 text-2xl font-semibold">Einsätze</h2>
          <Einsatzliste
            einsaetze={einsaetze}
            ziel={
              darf(person.rolle, "planen")
                ? (einsatz) =>
                    `/${istPlanbar(einsatz) ? "plan" : "einsatz"}/${einsatz.einsatzId}`
                : undefined
            }
            mitTag
            mitAuftrag={false}
          />
        </section>
      )}

      {verbrauch.length > 0 && (
        <section className="mt-10">
          <h2 className="mb-4 text-2xl font-semibold">Verbautes Material</h2>
          <ul className="karte divide-y divide-linie">
            {verbrauch.map((posten) => (
              <li
                key={posten.verbrauchId}
                className="flex items-start justify-between gap-6 px-5 py-4"
              >
                <div className="min-w-0 wrap-anywhere">
                  <p className="font-medium">{posten.material.bezeichnung}</p>
                  <p className="text-sm text-tinte-leise tabular-nums">
                    {posten.person.name}, {formatMoment(posten.erfasstAm)}
                  </p>
                </div>
                <p className="shrink-0 tabular-nums">
                  {formatZahl(posten.menge)} {posten.material.einheit}
                </p>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
