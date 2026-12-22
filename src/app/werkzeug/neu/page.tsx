import type { Metadata } from "next";
import { Werkzeugformular } from "@/components/werkzeugformular";
import { verlangeAnmeldung } from "@/lib/sitzung";

export const metadata: Metadata = { title: "Neues Werkzeug" };

export default async function NeuesWerkzeugSeite() {
  await verlangeAnmeldung("werkzeugPflegen");
  return (
    <>
      <h1 className="titel mb-8">Neues Werkzeug</h1>
      <Werkzeugformular />
    </>
  );
}
