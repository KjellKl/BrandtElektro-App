import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Materialformular } from "@/components/materialformular";
import { db } from "@/lib/db";
import { leseNummer } from "@/lib/format";
import { findeMaterial } from "@/lib/material";
import { verlangeAnmeldung } from "@/lib/sitzung";

export const metadata: Metadata = { title: "Material bearbeiten" };

export default async function MaterialBearbeitenSeite({
  params,
}: PageProps<"/material/[materialNr]">) {
  await verlangeAnmeldung("material");
  const nummer = leseNummer((await params).materialNr);
  const material = nummer && (await findeMaterial(db, nummer));
  if (!material) notFound();
  return (
    <>
      <h1 className="titel mb-8 wrap-anywhere">{material.bezeichnung}</h1>
      <Materialformular vorgaben={material} />
    </>
  );
}
