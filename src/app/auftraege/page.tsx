import { ClipboardList, Plus, SearchX } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Hinweis } from "@/components/anzeige";
import { Auftragstabelle } from "@/components/auftragstabelle";
import { FaelligePruefungen } from "@/components/faellige-pruefungen";
import { Filterleiste } from "@/components/filterleiste";
import { sucheAuftraege } from "@/lib/auftraege";
import { AUFTRAGSARTEN, STATUSWERTE, ausListe } from "@/lib/auswahl";
import { db } from "@/lib/db";
import { faelligePruefungen } from "@/lib/pruefungen";
import { verlangeAnmeldung } from "@/lib/sitzung";

export const metadata: Metadata = { title: "Aufträge" };

export default async function AuftraegeSeite({
  searchParams,
}: PageProps<"/auftraege">) {
  await verlangeAnmeldung("auftraege");
  const parameter = await searchParams;
  const suche = typeof parameter.suche === "string" ? parameter.suche : "";
  const status = ausListe(STATUSWERTE, parameter.status);
  const auftragsart = ausListe(AUFTRAGSARTEN, parameter.auftragsart);
  const gefiltert = Boolean(suche.trim() || status || auftragsart);
  const [auftraege, pruefungen] = await Promise.all([
    sucheAuftraege(db, { suche, status, auftragsart }),
    gefiltert ? [] : faelligePruefungen(db),
  ]);

  return (
    <>
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <h1 className="titel">Aufträge</h1>
        <Link href="/auftraege/neu" className="knopf knopf-haupt">
          <Plus aria-hidden className="size-5" />
          Neuer Auftrag
        </Link>
      </div>

      <FaelligePruefungen vertraege={pruefungen} />

      {(gefiltert || auftraege.length > 0) && (
        <Filterleiste
          suchlabel="Aufträge durchsuchen"
          platzhalter="Kunde, Nummer oder Beschreibung"
          werte={{ suche, status: status ?? "", auftragsart: auftragsart ?? "" }}
          auswahlen={[
            { name: "status", label: "Status", alle: "Jeder Status", werte: STATUSWERTE },
            { name: "auftragsart", label: "Auftragsart", alle: "Jede Auftragsart", werte: AUFTRAGSARTEN },
          ]}
        />
      )}

      {auftraege.length > 0 ? (
        <>
          <Auftragstabelle auftraege={auftraege} />
          <p role="status" className="mt-4 text-sm text-tinte-leise tabular-nums">
            {auftraege.length === 1 ? "1 Auftrag" : `${auftraege.length} Aufträge`}
          </p>
        </>
      ) : gefiltert ? (
        <Hinweis Icon={SearchX} titel="Kein Auftrag passt dazu">
          <p>Probier ein anderes Wort oder nimm einen Filter heraus.</p>
          <Link href="/auftraege" className="textlink">
            Alle Aufträge anzeigen
          </Link>
        </Hinweis>
      ) : (
        <Hinweis Icon={ClipboardList} titel="Noch keine Aufträge">
          <p>Sobald ein Kunde anruft, erfasst du den Auftrag hier statt auf einem Zettel.</p>
          <Link href="/auftraege/neu" className="textlink">
            Ersten Auftrag erfassen
          </Link>
        </Hinweis>
      )}
    </>
  );
}
