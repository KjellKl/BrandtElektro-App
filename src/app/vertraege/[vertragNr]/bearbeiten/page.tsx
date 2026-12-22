import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Vertragsformular } from "@/components/vertragsformular";
import { db } from "@/lib/db";
import {
  alsZahleneingabe,
  formatVertragNr,
  heute,
  leseNummer,
  tagAlsText,
} from "@/lib/format";
import { heutigerTag } from "@/lib/rechnungstage";
import { verlangeAnmeldung } from "@/lib/sitzung";
import { findeVertrag, giltAlsBezahlt } from "@/lib/vertraege";

export const metadata: Metadata = { title: "Wartungsvertrag bearbeiten" };

const alsText = (datum: Date | null) => (datum ? tagAlsText(datum) : "");

export default async function VertragBearbeitenSeite({
  params,
}: PageProps<"/vertraege/[vertragNr]/bearbeiten">) {
  await verlangeAnmeldung("abrechnen");
  const nummer = leseNummer((await params).vertragNr);
  const vertrag = nummer && (await findeVertrag(db, nummer));
  if (!vertrag) notFound();
  return (
    <>
      <h1 className="titel mb-2">Wartungsvertrag bearbeiten</h1>
      <p className="mb-8 text-tinte-leise wrap-anywhere">
        {formatVertragNr(vertrag.vertragNr)}, {vertrag.kunde.name}
      </p>
      <Vertragsformular
        kundenNr={vertrag.kundenNr}
        heute={heute()}
        vorgaben={{
          vertragNr: vertrag.vertragNr,
          jahrespauschale: alsZahleneingabe(vertrag.jahrespauschale / 100),
          beginn: tagAlsText(vertrag.beginn),
          ende: alsText(vertrag.ende),
          letztePruefungNotlicht: alsText(vertrag.letztePruefungNotlicht),
          letztePruefungStromkasten: alsText(vertrag.letztePruefungStromkasten),
          laufendesBezahlt: giltAlsBezahlt(vertrag, heutigerTag()) ? "ja" : "nein",
          abgerechnet: vertrag.rechnungen.length > 0,
        }}
      />
    </>
  );
}
