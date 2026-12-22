import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Kundenformular } from "@/components/kundenformular";
import { db } from "@/lib/db";
import { leseNummer, tagAlsText } from "@/lib/format";
import { findeKunde } from "@/lib/kunden";
import { verlangeAnmeldung } from "@/lib/sitzung";

export const metadata: Metadata = { title: "Kunde bearbeiten" };

export default async function KundeBearbeitenSeite({
  params,
}: PageProps<"/kunden/[kundenNr]/bearbeiten">) {
  await verlangeAnmeldung("auftraege");
  const nummer = leseNummer((await params).kundenNr);
  const kunde = nummer && (await findeKunde(db, nummer));
  if (!kunde) notFound();
  const { kundenNr, name, adresse, kundentyp, stammkunde, kundeSeit } = kunde;
  return (
    <>
      <h1 className="titel mb-8">Kunde bearbeiten</h1>
      <Kundenformular
        kundenNr={kundenNr}
        vorgaben={{ name, adresse, kundentyp, stammkunde, kundeSeit: tagAlsText(kundeSeit) }}
      />
    </>
  );
}
