import { ChevronLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { DruckenKnopf } from "@/components/angebot";
import { Druckblatt } from "@/components/druckblatt";
import { findeAuftrag } from "@/lib/auftraege";
import { db } from "@/lib/db";
import {
  formatAngebotNr,
  formatAuftragNr,
  formatEuro,
  formatKundenNr,
  heute,
  formatTag,
  leseNummer,
} from "@/lib/format";
import { verlangeAnmeldung } from "@/lib/sitzung";

export const metadata: Metadata = { title: "Angebot" };

/** Druckansicht. Menü und Knöpfe erscheinen nicht auf dem Papier. */
export default async function AngebotSeite({
  params,
}: PageProps<"/auftraege/[auftragNr]/angebot">) {
  await verlangeAnmeldung("auftraege");
  const nummer = leseNummer((await params).auftragNr);
  const auftrag = nummer && (await findeAuftrag(db, nummer));
  if (!auftrag || !auftrag.angebot) notFound();
  const { angebot, kunde } = auftrag;

  return (
    <>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4 print:hidden">
        <Link
          href={`/auftraege/${auftrag.auftragNr}`}
          className="inline-flex min-h-11 items-center gap-1 font-medium text-kupfer-dunkel hover:underline"
        >
          <ChevronLeft aria-hidden className="size-5" />
          Zum Auftrag
        </Link>
        <DruckenKnopf />
      </div>
      <Druckblatt
        empfaenger={kunde}
        angaben={[
          ["Datum", formatTag(new Date(heute(angebot.erstelltAm)))],
          ["Kundennummer", formatKundenNr(kunde.kundenNr)],
          ["Auftrag", formatAuftragNr(auftrag.auftragNr)],
        ]}
        titel={`Angebot ${formatAngebotNr(angebot.angebotNr)}`}
        auftrag={auftrag}
      >
        <p className="mt-10 flex justify-between gap-6 border-y border-tinte py-4 text-xl font-semibold tabular-nums">
          <span>Angebotsbetrag</span>
          <span>{formatEuro(angebot.betrag)}</span>
        </p>
        <p className="mt-10">
          Die Arbeit beginnt, sobald beide Seiten unterschrieben haben.
        </p>
        <div className="mt-24 grid grid-cols-2 gap-10 break-inside-avoid text-sm">
          <p className="border-t border-tinte pt-2">Datum, Unterschrift Kunde</p>
          <p className="border-t border-tinte pt-2">
            Datum, Unterschrift Elektro Brandt & Söhne
          </p>
        </div>
      </Druckblatt>
    </>
  );
}
