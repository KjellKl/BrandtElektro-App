import { CircleAlert } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Hinweis } from "@/components/anzeige";
import { Rabattbereich } from "@/components/rabattbereich";
import {
  Positionstabelle,
  Pruefhinweise,
  Zuschlagsbereich,
} from "@/components/rechnung";
import { RechnungErstellenKnopf } from "@/components/rechnungsknopf";
import { Zurueck } from "@/components/zurueck";
import { findeAuftrag } from "@/lib/auftraege";
import { db } from "@/lib/db";
import {
  formatAuftragNr,
  formatEuro,
  leseNummer,
} from "@/lib/format";
import { nachAnfahrten } from "@/lib/notdienst";
import { istPruefauftrag } from "@/lib/pruefregel";
import {
  ladeLeistung,
  ladeStundensaetze,
} from "@/lib/rechnungen";
import { berechneRechnung } from "@/lib/rechnungsregel";
import { darf } from "@/lib/rechte";
import { verlangeAnmeldung } from "@/lib/sitzung";

export const metadata: Metadata = { title: "Rechnung prüfen" };

/** Vorschau, solange nicht abgerechnet ist. Danach geht es zur fertigen Rechnung. */
export default async function VorschauSeite({
  params,
}: PageProps<"/auftraege/[auftragNr]/rechnung">) {
  const person = await verlangeAnmeldung("auftraege");
  const nummer = leseNummer((await params).auftragNr);
  const auftrag = nummer && (await findeAuftrag(db, nummer));
  if (!auftrag) notFound();
  const { auftragNr } = auftrag;
  if (auftrag.rechnung) redirect(`/rechnungen/${auftrag.rechnung.rechnungsNr}`);
  const zurueck = <Zurueck href={`/auftraege/${auftragNr}`} text="Zum Auftrag" />;

  if (istPruefauftrag(auftrag)) {
    return (
      <Hinweis Icon={CircleAlert} titel="Keine eigene Rechnung">
        <p>Der Prüfauftrag ist durch die Jahrespauschale bezahlt.</p>
        {zurueck}
      </Hinweis>
    );
  }

  if (!darf(person.rolle, "abrechnen") || auftrag.status !== "erledigt") {
    return (
      <Hinweis Icon={CircleAlert} titel="Noch keine Rechnung">
        <p>
          {auftrag.status === "erledigt"
            ? "Rechnungen erstellen Büro oder Inhaber."
            : "Abrechnen lässt sich der Auftrag erst, wenn er erledigt ist."}
        </p>
        {zurueck}
      </Hinweis>
    );
  }

  const leistung = await ladeLeistung(db, auftragNr);
  const { positionen, betrag, fehlendeSaetze, rabatt } = berechneRechnung(
    leistung,
    await ladeStundensaetze(db),
  );
  if (fehlendeSaetze.length > 0) {
    return (
      <Hinweis Icon={CircleAlert} titel="Es fehlt ein Stundensatz">
        <p>Noch nicht eingetragen: {fehlendeSaetze.join(", ")}.</p>
        {darf(person.rolle, "mitarbeiter") ? (
          <Link href="/mitarbeiter#stundensaetze" className="knopf knopf-haupt">
            Stundensätze eintragen
          </Link>
        ) : (
          <p>Der Inhaber trägt die Stundensätze unter „Mitarbeiter“ ein.</p>
        )}
        {zurueck}
      </Hinweis>
    );
  }

  const { angebot, kunde } = auftrag;
  const hinweise: string[] = [];
  if (angebot && betrag > angebot.betrag) {
    hinweise.push(
      `Die Rechnung liegt ${formatEuro(betrag - angebot.betrag)} über dem Angebot. Sprich das vorher mit dem Kunden ab.`,
    );
  }

  return (
    <>
      <div className="mb-4">{zurueck}</div>
      <h1 className="titel mb-2">Rechnung prüfen</h1>
      <p className="mb-8 text-tinte-leise tabular-nums">
        {formatAuftragNr(auftragNr)}, {auftrag.auftragsart}, {kunde.name}
      </p>
      <div className="max-w-3xl space-y-6">
        <Pruefhinweise texte={hinweise} />
        <section className="karte p-5 sm:p-8">
          <Positionstabelle positionen={positionen} betrag={betrag} />
          {angebot && (
            <p className="mt-4 flex justify-between gap-6 tabular-nums">
              <span className="text-tinte-leise">Zum Vergleich: Angebot</span>
              {formatEuro(angebot.betrag)}
            </p>
          )}
          {leistung.materialverbrauch.length > 0 && (
            <p className="mt-4 text-sm text-tinte-leise">
              Der Aufschlag von 30 % auf das Material ist enthalten.
            </p>
          )}
        </section>
        {rabatt && (
          <Rabattbereich auftragNr={auftragNr} rabatt={rabatt} rolle={person.rolle} />
        )}
        <Zuschlagsbereich
          anfahrten={nachAnfahrten(leistung.einsaetze)}
          stammkunde={kunde.stammkunde}
          rolle={person.rolle}
        />
        <p className="max-w-prose text-tinte-leise">
          Eine erstellte Rechnung lässt sich nicht mehr ändern. Stimmt etwas
          nicht, öffnen Inhaber oder Planung den Auftrag vorher wieder. Falsch
          erfasstes Material wird dann neu eingetragen.
        </p>
        {rabatt?.entscheidung === null ? (
          <p className="font-medium">
            Die Rechnung lässt sich erstellen, sobald der Inhaber über den
            Materialrabatt entschieden hat.
          </p>
        ) : (
          <RechnungErstellenKnopf auftragNr={auftragNr} betrag={betrag} />
        )}
      </div>
    </>
  );
}
