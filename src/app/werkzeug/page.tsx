import { Plus, SearchX, Wrench } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Hinweis } from "@/components/anzeige";
import { Filterleiste } from "@/components/filterleiste";
import { Werkzeugliste } from "@/components/werkzeugliste";
import { ausListe, STANDORTE } from "@/lib/auswahl";
import { db } from "@/lib/db";
import { darf } from "@/lib/rechte";
import { verlangeAnmeldung } from "@/lib/sitzung";
import { sucheWerkzeug } from "@/lib/werkzeug";

export const metadata: Metadata = { title: "Werkzeug" };

export default async function WerkzeugSeite({
  searchParams,
}: PageProps<"/werkzeug">) {
  const { mitarbeiterNr: ich, rolle } = await verlangeAnmeldung();
  const parameter = await searchParams;
  const suche = typeof parameter.suche === "string" ? parameter.suche : "";
  const standort = ausListe(STANDORTE, parameter.standort);
  const gefiltert = Boolean(suche.trim() || standort);
  const werkzeug = await sucheWerkzeug(db, { suche, standort });
  const meins = gefiltert ? [] : werkzeug.filter((w) => w.mitarbeiterNr === ich);
  const aenderbar = darf(rolle, "werkzeugPflegen");

  return (
    <>
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <h1 className="titel">Werkzeug</h1>
        {aenderbar && (
          <Link href="/werkzeug/neu" className="knopf knopf-haupt">
            <Plus aria-hidden className="size-5" />
            Neues Werkzeug
          </Link>
        )}
      </div>
      {meins.length > 0 && (
        <section className="mb-10" aria-labelledby="bei-mir">
          <h2 id="bei-mir" className="mb-4 text-2xl font-semibold">
            Bei mir
          </h2>
          <Werkzeugliste werkzeug={meins} ich={ich} aenderbar={aenderbar} />
        </section>
      )}
      {meins.length > 0 && (
        <h2 className="mb-4 text-2xl font-semibold">Alle Werkzeuge</h2>
      )}
      {(gefiltert || werkzeug.length > 0) && (
        <Filterleiste
          suchlabel="Werkzeug durchsuchen"
          platzhalter="Werkzeug, Nummer oder Person"
          werte={{ suche, standort: standort ?? "" }}
          auswahlen={[
            { name: "standort", label: "Standort", alle: "Jeder Standort", werte: STANDORTE },
          ]}
        />
      )}
      {werkzeug.length > 0 ? (
        <Werkzeugliste werkzeug={werkzeug} ich={ich} aenderbar={aenderbar} />
      ) : gefiltert ? (
        <Hinweis Icon={SearchX} titel="Kein Werkzeug passt dazu">
          <p>Probier nur einen Teil der Bezeichnung oder einen anderen Standort.</p>
          <Link href="/werkzeug" className="textlink">
            Alle Werkzeuge anzeigen
          </Link>
        </Hinweis>
      ) : (
        <Hinweis Icon={Wrench} titel="Noch kein Werkzeug">
          <p>Hier siehst du später, was in der Werkstatt liegt und was bei wem im Bus ist.</p>
          {aenderbar ? (
            <Link href="/werkzeug/neu" className="textlink">
              Erstes Werkzeug anlegen
            </Link>
          ) : (
            <p>Planung oder Inhaber legen das Werkzeug an.</p>
          )}
        </Hinweis>
      )}
    </>
  );
}
