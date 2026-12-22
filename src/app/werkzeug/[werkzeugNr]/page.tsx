import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { WerkzeugEntfernen, Werkzeugformular } from "@/components/werkzeugformular";
import { db } from "@/lib/db";
import { formatTag, formatWerkzeugNr, leseNummer } from "@/lib/format";
import { ladeMitarbeiter } from "@/lib/mitarbeiter";
import { verlangeAnmeldung } from "@/lib/sitzung";
import { findeWerkzeug } from "@/lib/werkzeug";

export const metadata: Metadata = { title: "Werkzeug bearbeiten" };

export default async function WerkzeugBearbeitenSeite({
  params,
}: PageProps<"/werkzeug/[werkzeugNr]">) {
  await verlangeAnmeldung("werkzeugPflegen");
  const nummer = leseNummer((await params).werkzeugNr);
  const werkzeug = nummer && (await findeWerkzeug(db, nummer));
  if (!werkzeug) notFound();
  const { werkzeugNr, bezeichnung, mitarbeiterNr, mitarbeiter, entnommenAm } = werkzeug;
  const personen = await ladeMitarbeiter(db);
  return (
    <>
      <h1 className="titel wrap-anywhere">{bezeichnung}</h1>
      <p className="mt-2 mb-8 text-tinte-leise tabular-nums">
        {formatWerkzeugNr(werkzeugNr)},{" "}
        {mitarbeiter && entnommenAm
          ? `bei ${mitarbeiter.name} seit ${formatTag(entnommenAm)}`
          : "in der Werkstatt"}
      </p>
      <Werkzeugformular
        vorgaben={{ werkzeugNr, bezeichnung, mitarbeiterNr }}
        personen={personen.map((p) => ({ mitarbeiterNr: p.mitarbeiterNr, name: p.name }))}
      />
      <WerkzeugEntfernen werkzeugNr={werkzeugNr} bezeichnung={bezeichnung} />
    </>
  );
}
