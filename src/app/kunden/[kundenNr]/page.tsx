import { ClipboardList, Pencil, Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Angabe, Hinweis } from "@/components/anzeige";
import { Auftragstabelle } from "@/components/auftragstabelle";
import { Vertragsbereich } from "@/components/vertragsbereich";
import { db } from "@/lib/db";
import { formatKundenNr, formatTag, leseNummer } from "@/lib/format";
import { findeKunde } from "@/lib/kunden";
import { verlangeAnmeldung } from "@/lib/sitzung";

export async function generateMetadata({
  params,
}: PageProps<"/kunden/[kundenNr]">): Promise<Metadata> {
  const nummer = leseNummer((await params).kundenNr);
  return { title: nummer ? `Kunde ${formatKundenNr(nummer)}` : "Kunde" };
}

export default async function KundeSeite({
  params,
}: PageProps<"/kunden/[kundenNr]">) {
  const person = await verlangeAnmeldung("auftraege");
  const nummer = leseNummer((await params).kundenNr);
  const kunde = nummer && (await findeKunde(db, nummer));
  if (!kunde) notFound();

  return (
    <>
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <h1 className="titel min-w-0 wrap-anywhere">{kunde.name}</h1>
        <div className="flex flex-wrap gap-3">
          <Link
            href={`/kunden/${kunde.kundenNr}/bearbeiten`}
            className="knopf knopf-neben"
          >
            <Pencil aria-hidden className="size-4" />
            Bearbeiten
          </Link>
          <Link
            href={`/auftraege/neu?kunde=${kunde.kundenNr}`}
            className="knopf knopf-haupt"
          >
            <Plus aria-hidden className="size-5" />
            Neuer Auftrag
          </Link>
        </div>
      </div>
      <dl className="karte mb-10 grid gap-5 p-5 sm:grid-cols-2 sm:p-8 lg:grid-cols-4">
        <Angabe name="Adresse">{kunde.adresse}</Angabe>
        <Angabe name="Kundennummer">{formatKundenNr(kunde.kundenNr)}</Angabe>
        <Angabe name="Kundentyp">
          {kunde.kundentyp}
          {kunde.stammkunde && ", Stammkunde"}
        </Angabe>
        <Angabe name="Kunde seit">{formatTag(kunde.kundeSeit)}</Angabe>
      </dl>
      <Vertragsbereich kunde={kunde} rolle={person.rolle} />
      {kunde.auftraege.length > 0 ? (
        <>
          <h2 className="mb-4 text-2xl font-semibold">Aufträge</h2>
          <Auftragstabelle auftraege={kunde.auftraege} mitKunde={false} />
        </>
      ) : (
        <Hinweis Icon={ClipboardList} titel="Noch keine Aufträge">
          <p>Für diesen Kunden ist bisher nichts erfasst.</p>
        </Hinweis>
      )}
    </>
  );
}
