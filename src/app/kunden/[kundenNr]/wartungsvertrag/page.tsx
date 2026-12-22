import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Vertragsformular } from "@/components/vertragsformular";
import { db } from "@/lib/db";
import { heute, leseNummer } from "@/lib/format";
import { findeKunde } from "@/lib/kunden";
import { verlangeAnmeldung } from "@/lib/sitzung";

export const metadata: Metadata = { title: "Neuer Wartungsvertrag" };

export default async function NeuerVertragSeite({
  params,
}: PageProps<"/kunden/[kundenNr]/wartungsvertrag">) {
  await verlangeAnmeldung("abrechnen");
  const nummer = leseNummer((await params).kundenNr);
  const kunde = nummer && (await findeKunde(db, nummer));
  if (!kunde || kunde.kundentyp !== "Firma") notFound();
  return (
    <>
      <h1 className="titel mb-2">Neuer Wartungsvertrag</h1>
      <p className="mb-8 text-tinte-leise wrap-anywhere">{kunde.name}</p>
      <Vertragsformular kundenNr={kunde.kundenNr} heute={heute()} />
    </>
  );
}
