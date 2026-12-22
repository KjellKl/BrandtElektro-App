import type { Metadata } from "next";
import { Mitarbeiterformular } from "@/components/mitarbeiterformular";
import { verlangeAnmeldung } from "@/lib/sitzung";

export const metadata: Metadata = { title: "Neuer Mitarbeiter" };

export default async function NeuerMitarbeiterSeite() {
  await verlangeAnmeldung("mitarbeiter");
  return (
    <>
      <h1 className="titel mb-8">Neuer Mitarbeiter</h1>
      <Mitarbeiterformular />
    </>
  );
}
