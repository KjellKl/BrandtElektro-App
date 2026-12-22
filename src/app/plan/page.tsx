import { CalendarCheck, ChevronLeft, ChevronRight, Users } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { z } from "zod";
import { Faelligkeit, Hinweis } from "@/components/anzeige";
import { Einsatzliste } from "@/components/einsatzliste";
import { Wochentabelle } from "@/components/wochentabelle";
import { db } from "@/lib/db";
import {
  istPlanbar,
  ladeEinsaetze,
  ladeNichtEingeplante,
  nachTeams,
  type Planeinsatz,
} from "@/lib/einsaetze";
import { formatAuftragNr, heute, tagAlsText } from "@/lib/format";
import { ladeMitarbeiter } from "@/lib/mitarbeiter";
import { darf } from "@/lib/rechte";
import { verlangeAnmeldung } from "@/lib/sitzung";
import {
  formatTagKurz,
  formatWochentag,
  kalenderwoche,
  montag,
  plusTage,
} from "@/lib/woche";

export const metadata: Metadata = { title: "Plan" };

export default async function PlanSeite({ searchParams }: PageProps<"/plan">) {
  const person = await verlangeAnmeldung();
  const parameter = (await searchParams).tag;
  const heutigerTag = new Date(heute());
  const gewaehlt = z.iso.date().safeParse(parameter);
  const start = montag(gewaehlt.success ? new Date(gewaehlt.data) : heutigerTag);
  const tage = Array.from({ length: 7 }, (_, i) => plusTage(start, i));

  const ganzerPlan = darf(person.rolle, "ganzerPlan");
  const planen = darf(person.rolle, "planen");
  const einsaetze = await ladeEinsaetze(db, {
    von: tage[0],
    bis: tage[6],
    mitarbeiterNr: ganzerPlan ? undefined : person.mitarbeiterNr,
  });
  const personen = ganzerPlan
    ? (await ladeMitarbeiter(db)).filter((eintrag) => eintrag.qualifikation)
    : [];
  const offene = ganzerPlan ? await ladeNichtEingeplante(db) : [];

  // Geplantes lässt sich umplanen, bei Erfasstem geht es um Stunden und Material.
  const ziel = (einsatz: Planeinsatz) =>
    !ganzerPlan || (planen && !istPlanbar(einsatz))
      ? `/einsatz/${einsatz.einsatzId}`
      : planen
        ? `/plan/${einsatz.einsatzId}`
        : `/auftraege/${einsatz.auftrag.auftragNr}`;
  const belegteTage = tage
    .map((tag) => ({
      tag,
      eintraege: nachTeams(einsaetze.filter((e) => +e.datum === +tag)),
    }))
    .filter(({ eintraege }) => eintraege.length > 0);

  return (
    <>
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="titel">{ganzerPlan ? "Plan" : "Meine Einsätze"}</h1>
          <p className="mt-2 text-tinte-leise tabular-nums">
            KW {kalenderwoche(start)}, {formatTagKurz(tage[0])} bis{" "}
            {formatTagKurz(tage[6])}
            {tage[6].getUTCFullYear()}
          </p>
        </div>
        <nav aria-label="Woche wechseln" className="flex gap-2">
          <Link
            href={`/plan?tag=${tagAlsText(plusTage(start, -7))}`}
            aria-label="Vorige Woche"
            className="knopf knopf-neben px-3"
          >
            <ChevronLeft aria-hidden className="size-5" />
          </Link>
          <Link href="/plan" className="knopf knopf-neben">
            Diese Woche
          </Link>
          <Link
            href={`/plan?tag=${tagAlsText(plusTage(start, 7))}`}
            aria-label="Nächste Woche"
            className="knopf knopf-neben px-3"
          >
            <ChevronRight aria-hidden className="size-5" />
          </Link>
        </nav>
      </div>

      {ganzerPlan && personen.length === 0 ? (
        <Hinweis Icon={Users} titel="Noch niemand zum Einplanen">
          <p>Lehrlinge, Gesellen und Meister erscheinen hier, sobald der Inhaber sie anlegt.</p>
          {darf(person.rolle, "mitarbeiter") && (
            <Link href="/mitarbeiter/neu" className="textlink">
              Mitarbeiter anlegen
            </Link>
          )}
        </Hinweis>
      ) : (
        <>
          {ganzerPlan && (
            <div className="hidden lg:block">
              <Wochentabelle
                tage={tage}
                heute={heutigerTag}
                personen={personen}
                einsaetze={einsaetze}
                ziel={ziel}
              />
            </div>
          )}
          <div className={`space-y-6 ${ganzerPlan ? "lg:hidden" : "max-w-3xl"}`}>
            {belegteTage.map(({ tag, eintraege }) => (
              <section key={+tag}>
                <h2 className="mb-2 text-xl font-semibold tabular-nums">
                  {+tag === +heutigerTag && "Heute, "}
                  {formatWochentag(tag)} {formatTagKurz(tag)}
                </h2>
                <Einsatzliste
                  einsaetze={eintraege}
                  ziel={ziel}
                  mitTeam={ganzerPlan}
                />
              </section>
            ))}
            {belegteTage.length === 0 && (
              <Hinweis Icon={CalendarCheck} titel="Keine Einsätze in dieser Woche">
                <p>Neue Einsätze erscheinen hier, sobald sie geplant sind.</p>
              </Hinweis>
            )}
          </div>
        </>
      )}

      {offene.length > 0 && (
        <section className="mt-12">
          <h2 className="mb-4 text-2xl font-semibold">Noch nicht eingeplant</h2>
          <ul className="karte divide-y divide-linie">
            {offene.map((auftrag) => (
              <li
                key={auftrag.auftragNr}
                className="flex flex-wrap items-center gap-x-6 gap-y-3 px-5 py-4"
              >
                <div className="min-w-0 flex-1 basis-72 wrap-anywhere">
                  <Link href={`/auftraege/${auftrag.auftragNr}`} className="line-clamp-2 font-medium hover:underline">
                    {auftrag.beschreibung}
                  </Link>
                  <p className="text-sm text-tinte-leise tabular-nums">
                    {formatAuftragNr(auftrag.auftragNr)}, {auftrag.auftragsart},{" "}
                    {auftrag.kunde.name}
                  </p>
                </div>
                <div className="w-28 text-sm tabular-nums sm:text-right">
                  <span className="sr-only">Fällig: </span>
                  <Faelligkeit {...auftrag} />
                </div>
                {planen && (
                  <Link
                    href={`/plan/neu?auftrag=${auftrag.auftragNr}${start > heutigerTag ? `&tag=${tagAlsText(start)}` : ""}`}
                    className="knopf knopf-neben"
                  >
                    Einplanen
                  </Link>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
