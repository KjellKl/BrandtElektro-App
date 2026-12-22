import { CircleCheck } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Hinweis } from "@/components/anzeige";
import { Pruefauftragsformular } from "@/components/pruefauftragsformular";
import { Zurueck } from "@/components/zurueck";
import { db } from "@/lib/db";
import { formatTag, formatVertragNr, leseNummer } from "@/lib/format";
import { ohneAuftrag, stehtAn } from "@/lib/pruefregel";
import { heutigerTag } from "@/lib/rechnungstage";
import { verlangeAnmeldung } from "@/lib/sitzung";
import { findeVertrag } from "@/lib/vertraege";

export const metadata: Metadata = { title: "Prüfauftrag anlegen" };

export default async function PruefauftragSeite({
  params,
}: PageProps<"/vertraege/[vertragNr]/pruefauftrag">) {
  await verlangeAnmeldung("auftraege");
  const nummer = leseNummer((await params).vertragNr);
  const vertrag = nummer && (await findeVertrag(db, nummer));
  if (!vertrag) notFound();
  const { kunde, vertragNr } = vertrag;
  const heute = heutigerTag();
  const pruefungen = ohneAuftrag(vertrag);
  const zurueck = <Zurueck href={`/vertraege/${vertragNr}`} text="Zum Vertrag" />;
  if (pruefungen.length === 0) {
    return (
      <Hinweis Icon={CircleCheck} titel="Keine Prüfung offen">
        <p>Es gibt schon einen Prüfauftrag, oder der Vertrag endet vor der nächsten Prüfung.</p>
        {zurueck}
      </Hinweis>
    );
  }
  return (
    <>
      <div className="mb-4">{zurueck}</div>
      <h1 className="titel mb-2">Prüfauftrag anlegen</h1>
      <p className="mb-8 text-tinte-leise tabular-nums wrap-anywhere">
        {formatVertragNr(vertragNr)}, {kunde.name}, {kunde.adresse}
      </p>
      <Pruefauftragsformular
        vertragNr={vertragNr}
        pruefungen={pruefungen.map((pruefung) => ({
          art: pruefung.art,
          name: pruefung.name,
          faellig: formatTag(pruefung.faelligAm),
          stehtAn: stehtAn(pruefung, heute),
        }))}
      />
    </>
  );
}
