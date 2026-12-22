import { FileWarning } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { Hinweis } from "@/components/anzeige";
import { Auftragskarte } from "@/components/auftragskarte";
import { Einsatzformular } from "@/components/einsatzformular";
import { FREIGABETEXTE, pruefeFreigabe } from "@/lib/angebotsregel";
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
  const freigabe = pruefeFreigabe(auftrag);
  if (freigabe !== "frei") {
    return (
      <Hinweis Icon={FileWarning} titel="Noch nicht freigegeben">
        <p>{FREIGABETEXTE[freigabe]}. Danach lässt sich der Auftrag einplanen.</p>
        <Link href={`/auftraege/${auftrag.auftragNr}`} className="textlink">
          Zum Auftrag
        </Link>
      </Hinweis>
    );
  }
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
