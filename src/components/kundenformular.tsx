"use client";

import type { ComponentProps } from "react";
import { speichereKunde } from "@/app/kunden/aktionen";
import { Formularfuss, Meldung, useFormular } from "./felder";
import { Kundenfelder } from "./kundenfelder";

export function Kundenformular({
  kundenNr,
  vorgaben,
}: {
  kundenNr: number;
  vorgaben: ComponentProps<typeof Kundenfelder>["vorgaben"];
}) {
  const { fehler, meldung, speichert, formular } = useFormular(
    speichereKunde.bind(null, kundenNr),
  );
  return (
    <form {...formular} className="max-w-3xl space-y-6">
      <Meldung text={meldung} />
      <div className="karte space-y-5 p-5 sm:p-8">
        <Kundenfelder vorgaben={vorgaben} fehler={fehler} />
      </div>
      <Formularfuss speichert={speichert} text="Kunde speichern" abbrechen={`/kunden/${kundenNr}`} />
    </form>
  );
}
