import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Auftragskarte } from "@/components/auftragskarte";
import { Einsatzformular } from "@/components/einsatzformular";
import { db } from "@/lib/db";
import { findeEinsatz } from "@/lib/einsaetze";
import { leseNummer, tagAlsText } from "@/lib/format";
import { ladeMitarbeiter } from "@/lib/mitarbeiter";
import { verlangeAnmeldung } from "@/lib/sitzung";

export const metadata: Metadata = { title: "Einsatz ändern" };

export default async function EinsatzAendernSeite({
  params,
}: PageProps<"/plan/[einsatzId]">) {
  await verlangeAnmeldung("planen");
  const nummer = leseNummer((await params).einsatzId);
  const einsatz = nummer && (await findeEinsatz(db, nummer));
  if (!einsatz) notFound();
  const personen = await ladeMitarbeiter(db);
  const datum = tagAlsText(einsatz.datum);

  return (
    <>
      <h1 className="titel mb-8">Einsatz ändern</h1>
      <div className="grid items-start gap-6 lg:grid-cols-[2fr_1fr]">
        <div>
          <Einsatzformular
            ziel={{ einsatzId: einsatz.einsatzId }}
            personen={personen.filter((person) => person.qualifikation)}
            vorgaben={{
              datum,
              beginn: einsatz.beginn,
              stunden: einsatz.stunden.toLocaleString("de-DE"),
              team: einsatz.team,
            }}
            abbrechen={`/plan?tag=${datum}`}
          />
        </div>
        <Auftragskarte auftrag={einsatz.auftrag} />
      </div>
    </>
  );
}
