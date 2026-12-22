import type { Metadata } from "next";
import { Materialformular } from "@/components/materialformular";
import { verlangeAnmeldung } from "@/lib/sitzung";

export const metadata: Metadata = { title: "Neues Material" };

export default async function NeuesMaterialSeite() {
  await verlangeAnmeldung("material");
  return (
    <>
      <h1 className="titel mb-8">Neues Material</h1>
      <Materialformular />
    </>
  );
}
