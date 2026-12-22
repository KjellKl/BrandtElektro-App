import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Mitarbeiterformular } from "@/components/mitarbeiterformular";
import { Zugangsbereich } from "@/components/zugangsbereich";
import { db } from "@/lib/db";
import { leseNummer } from "@/lib/format";
import { findeMitarbeiter, ladeZugangsstand } from "@/lib/mitarbeiter";
import { verlangeAnmeldung } from "@/lib/sitzung";

export const metadata: Metadata = { title: "Mitarbeiter bearbeiten" };

export default async function MitarbeiterBearbeitenSeite({
  params,
}: PageProps<"/mitarbeiter/[mitarbeiterNr]">) {
  const ich = await verlangeAnmeldung("mitarbeiter");
  const nummer = leseNummer((await params).mitarbeiterNr);
  const person = nummer && (await findeMitarbeiter(db, nummer));
  if (!person) notFound();
  return (
    <>
      <h1 className="titel mb-8 wrap-anywhere">{person.name}</h1>
      <Mitarbeiterformular vorgaben={person} />
      <Zugangsbereich
        mitarbeiterNr={person.mitarbeiterNr}
        name={person.name}
        stand={(await ladeZugangsstand(db))(person.mitarbeiterNr)}
        ich={person.mitarbeiterNr === ich.mitarbeiterNr}
      />
    </>
  );
}
