import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DruckenKnopf } from "@/components/angebot";
import { Druckblatt } from "@/components/druckblatt";
import { Positionstabelle } from "@/components/rechnung";
import { Zahlungsbereich } from "@/components/zahlungsbereich";
import { Zurueck } from "@/components/zurueck";
import { findeAuftrag } from "@/lib/auftraege";
import { db } from "@/lib/db";
import { formatKundenNr, formatRechnungsNr, formatTag, leseNummer } from "@/lib/format";
import { findeRechnung, herkunft } from "@/lib/rechnungen";
import { verlangeAnmeldung } from "@/lib/sitzung";
import { findeVertrag } from "@/lib/vertraege";

export const metadata: Metadata = { title: "Rechnung" };

/** Fertige Rechnung zum Drucken, für einen Auftrag (R5) oder ein Vertragsjahr (R9). */
export default async function RechnungSeite({
  params,
}: PageProps<"/rechnungen/[rechnungsNr]">) {
  const person = await verlangeAnmeldung("auftraege");
  const nummer = leseNummer((await params).rechnungsNr);
  const rechnung = nummer && (await findeRechnung(db, { rechnungsNr: nummer }));
  if (!rechnung) notFound();
  const { auftragNr, vertragNr } = rechnung;
  const auftrag = auftragNr ? await findeAuftrag(db, auftragNr) : null;
  const vertrag = vertragNr ? await findeVertrag(db, vertragNr) : null;
  const kundenNr = (auftrag ?? vertrag)?.kundenNr;
  const { art, nummer: bezug, ziel } = herkunft(rechnung);

  return (
    <>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4 print:hidden">
        <Zurueck href={ziel} text={art === "Auftrag" ? "Zum Auftrag" : "Zum Vertrag"} />
        <DruckenKnopf />
      </div>
      <Zahlungsbereich rechnung={rechnung} rolle={person.rolle} />
      <Druckblatt
        empfaenger={{ name: rechnung.kundenname, adresse: rechnung.kundenadresse }}
        angaben={[
          ["Datum", formatTag(rechnung.rechnungsdatum)],
          ...(kundenNr
            ? [["Kundennummer", formatKundenNr(kundenNr)] satisfies [string, string]]
            : []),
          [art, bezug],
        ]}
        titel={`Rechnung ${formatRechnungsNr(rechnung.rechnungsNr)}`}
        auftrag={auftrag ?? undefined}
      >
        <div className="mt-10">
          <Positionstabelle {...rechnung} />
        </div>
        <p className="mt-10 tabular-nums">
          Bitte zahlen Sie den Betrag bis zum {formatTag(rechnung.faelligAm)}.
        </p>
      </Druckblatt>
    </>
  );
}
