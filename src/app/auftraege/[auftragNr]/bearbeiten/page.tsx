import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Auftragsformular } from "@/components/auftragsformular";
import { istAngebotOffen } from "@/lib/angebotsregel";
import { findeAuftrag } from "@/lib/auftraege";
import { db } from "@/lib/db";
import {
  alsZahleneingabe,
  formatAuftragNr,
  heute,
  leseNummer,
  tagAlsText,
} from "@/lib/format";
import { kundenZurAuswahl } from "@/lib/kunden";
import { istPruefauftrag } from "@/lib/pruefregel";
import { verlangeAnmeldung } from "@/lib/sitzung";

export const metadata: Metadata = { title: "Auftrag bearbeiten" };

export default async function AuftragBearbeitenSeite({
  params,
}: PageProps<"/auftraege/[auftragNr]/bearbeiten">) {
  await verlangeAnmeldung("auftraege");
  const nummer = leseNummer((await params).auftragNr);
  const auftrag = nummer && (await findeAuftrag(db, nummer));
  if (!auftrag) notFound();
  if (auftrag.status === "abgerechnet") redirect(`/auftraege/${nummer}`);
  const { auftragNr, auftragsart, beschreibung, faelligAm, angebot } = auftrag;
  const kunden = await kundenZurAuswahl(db);

  return (
    <>
      <h1 className="titel mb-8 tabular-nums">
        {formatAuftragNr(auftragNr)} bearbeiten
      </h1>
      <Auftragsformular
        kunden={kunden}
        heute={heute()}
        abbrechen={`/auftraege/${auftragNr}`}
        vorgaben={{
          auftragNr,
          vertragNr: auftrag.vertragNr,
          pruefauftrag: istPruefauftrag(auftrag),
          auftragsart,
          beschreibung,
          kunde: kunden.find((kunde) => kunde.kundenNr === auftrag.kundenNr),
          eingegangenAm: tagAlsText(auftrag.eingegangenAm),
          faelligAm: faelligAm ? tagAlsText(faelligAm) : undefined,
          geschaetzteKosten:
            auftrag.geschaetzteKosten === null
              ? undefined
              : alsZahleneingabe(auftrag.geschaetzteKosten / 100),
          angebotUnterschrieben:
            istAngebotOffen(auftrag.status) &&
            Boolean(angebot?.unterschriebenKunde || angebot?.unterschriebenInhaber),
        }}
      />
    </>
  );
}
