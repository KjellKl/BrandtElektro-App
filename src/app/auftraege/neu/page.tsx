import type { Metadata } from "next";
import { Auftragsformular } from "@/components/auftragsformular";
import { db } from "@/lib/db";
import { heute, leseNummer } from "@/lib/format";
import { kundenZurAuswahl } from "@/lib/kunden";
import { verlangeAnmeldung } from "@/lib/sitzung";

export const metadata: Metadata = { title: "Neuer Auftrag" };

export default async function NeuerAuftragSeite({
  searchParams,
}: PageProps<"/auftraege/neu">) {
  await verlangeAnmeldung("auftraege");
  const { kunde } = await searchParams;
  const kundenNr = leseNummer(typeof kunde === "string" ? kunde : undefined);
  const kunden = await kundenZurAuswahl(db);
  const heutigerTag = heute();

  return (
    <>
      <h1 className="titel mb-8">Neuer Auftrag</h1>
      <Auftragsformular
        kunden={kunden}
        heute={heutigerTag}
        abbrechen={kundenNr ? `/kunden/${kundenNr}` : "/auftraege"}
        vorgaben={{
          auftragNr: null,
          kunde: kunden.find((eintrag) => eintrag.kundenNr === kundenNr),
          eingegangenAm: heutigerTag,
        }}
      />
    </>
  );
}
