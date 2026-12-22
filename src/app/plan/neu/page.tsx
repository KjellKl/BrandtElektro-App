import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { z } from "zod";
import { Auftragskarte } from "@/components/auftragskarte";
import { Einsatzformular } from "@/components/einsatzformular";
import { findeAuftrag } from "@/lib/auftraege";
import { db } from "@/lib/db";
import { heute, leseNummer } from "@/lib/format";
import { ladeMitarbeiter } from "@/lib/mitarbeiter";
import { verlangeAnmeldung } from "@/lib/sitzung";

export const metadata: Metadata = { title: "Einsatz planen" };

export default async function EinsatzPlanenSeite({
  searchParams,
}: PageProps<"/plan/neu">) {
  await verlangeAnmeldung("planen");
  const parameter = await searchParams;
  const nummer = leseNummer(String(parameter.auftrag));
  const auftrag = nummer && (await findeAuftrag(db, nummer));
  if (!auftrag) notFound();
  const tag = z.iso.date().safeParse(parameter.tag);
  const personen = await ladeMitarbeiter(db);

  return (
    <>
      <h1 className="titel mb-8">Einsatz planen</h1>
      <div className="grid items-start gap-6 lg:grid-cols-[2fr_1fr]">
        <div>
          <Einsatzformular
            ziel={{ auftragNr: auftrag.auftragNr }}
            personen={personen.filter((person) => person.qualifikation)}
            vorgaben={{
              datum: tag.success ? tag.data : heute(),
              beginn: "08:00",
              stunden: "",
              team: [],
            }}
            abbrechen="/plan"
          />
        </div>
        <Auftragskarte auftrag={auftrag} />
      </div>
    </>
  );
}
