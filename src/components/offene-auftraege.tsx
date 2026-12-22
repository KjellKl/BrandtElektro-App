import Link from "next/link";
import { FREIGABETEXTE, pruefeFreigabe } from "@/lib/angebotsregel";
import type { ladeNichtEingeplante } from "@/lib/einsaetze";
import { formatAuftragNr } from "@/lib/format";
import { Faelligkeit } from "./anzeige";

type Auftrag = Awaited<ReturnType<typeof ladeNichtEingeplante>>[number];

/** Aufträge unter dem Plan, die noch niemand übernommen hat. */
export function OffeneAuftraege({
  auftraege,
  planen,
  tag,
}: {
  auftraege: Auftrag[];
  planen: boolean;
  tag?: string;
}) {
  return (
    <section className="mt-12">
      <h2 className="mb-4 text-2xl font-semibold">Noch nicht eingeplant</h2>
      <ul className="karte divide-y divide-linie">
        {auftraege.map((auftrag) => (
          <OffenerAuftrag
            key={auftrag.auftragNr}
            auftrag={auftrag}
            planen={planen}
            tag={tag}
          />
        ))}
      </ul>
    </section>
  );
}

function OffenerAuftrag({
  auftrag,
  planen,
  tag,
}: {
  auftrag: Auftrag;
  planen: boolean;
  tag?: string;
}) {
  const detail = `/auftraege/${auftrag.auftragNr}`;
  const freigabe = pruefeFreigabe(auftrag);
  return (
    <li className="flex flex-wrap items-center gap-x-6 gap-y-3 px-5 py-4">
      <div className="min-w-0 flex-1 basis-72 wrap-anywhere">
        <Link href={detail} className="line-clamp-2 font-medium hover:underline">
          {auftrag.beschreibung}
        </Link>
        <p className="text-sm text-tinte-leise tabular-nums">
          {formatAuftragNr(auftrag.auftragNr)}, {auftrag.auftragsart},{" "}
          {auftrag.kunde.name}
        </p>
        {freigabe !== "frei" && (
          <p className="text-sm font-medium text-kupfer-dunkel">
            {FREIGABETEXTE[freigabe]}
          </p>
        )}
      </div>
      <div className="w-28 text-sm tabular-nums sm:text-right">
        <span className="sr-only">Fällig: </span>
        <Faelligkeit {...auftrag} />
      </div>
      {planen && (
        <Link
          href={
            freigabe === "frei"
              ? `/plan/neu?auftrag=${auftrag.auftragNr}${tag ? `&tag=${tag}` : ""}`
              : detail
          }
          className="knopf knopf-neben sm:w-44"
        >
          {freigabe === "frei" ? "Einplanen" : "Freigabe klären"}
        </Link>
      )}
    </li>
  );
}
