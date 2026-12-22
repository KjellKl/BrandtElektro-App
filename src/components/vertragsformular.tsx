"use client";

import { useState } from "react";
import { speichereVertrag } from "@/app/vertraege/aktionen";
import {
  Auswahlknoepfe,
  Formularfuss,
  Meldung,
  Textfeld,
  useFormular,
} from "./felder";

export function Vertragsformular({
  kundenNr,
  heute,
  vorgaben,
}: {
  kundenNr: number;
  heute: string;
  vorgaben?: {
    vertragNr: number;
    jahrespauschale: string;
    beginn: string;
    ende: string;
    letztePruefungNotlicht: string;
    letztePruefungStromkasten: string;
    laufendesBezahlt: "ja" | "nein";
    /** Nach der ersten Rechnung steht der Beginn fest. */
    abgerechnet: boolean;
  };
}) {
  const [beginn, setBeginn] = useState(vorgaben?.beginn ?? "");
  const { fehler, meldung, speichert, formular } = useFormular(
    speichereVertrag.bind(null, { kundenNr, vertragNr: vorgaben?.vertragNr }),
  );
  const feststehend = vorgaben?.abgerechnet ?? false;
  const laeuftSchon = beginn !== "" && beginn < heute;
  return (
    <form {...formular} className="max-w-3xl space-y-6">
      <Meldung text={meldung ?? fehler.kunde} />
      <div className="karte space-y-5 p-5 sm:p-8">
        <div className="grid gap-5 sm:grid-cols-3">
          <Textfeld
            feld="jahrespauschale"
            label="Jahrespauschale in €"
            inputMode="decimal"
            placeholder="z. B. 480"
            defaultValue={vorgaben?.jahrespauschale}
            pflicht
            fehler={fehler}
          />
          <Textfeld
            feld="beginn"
            label="Beginn"
            type="date"
            value={beginn}
            onChange={(ereignis) => setBeginn(ereignis.target.value)}
            readOnly={feststehend}
            pflicht
            fehler={fehler}
          />
          <Textfeld feld="ende" label="Endet am" type="date" defaultValue={vorgaben?.ende} fehler={fehler} />
        </div>
        <p className="max-w-prose text-sm text-tinte-leise">
          {feststehend && "Es gibt schon eine Rechnung, deshalb steht der Beginn fest. "}
          Ohne Enddatum läuft der Vertrag weiter. Eine neue Pauschale gilt nur
          für künftige Rechnungen.
        </p>
        {laeuftSchon && !feststehend && (
          <Auswahlknoepfe
            feld="laufendesBezahlt"
            label="Ist das laufende Vertragsjahr schon abgerechnet?"
            werte={[
              { wert: "ja", name: "Ja" },
              { wert: "nein", name: "Nein" },
            ]}
            gewaehlt={vorgaben?.laufendesBezahlt}
            fehler={fehler}
          />
        )}
      </div>
      <fieldset className="karte p-5 sm:p-8">
        <legend className="sr-only">Letzte Prüfungen</legend>
        <h2 aria-hidden className="mb-5 text-xl font-semibold">
          Letzte Prüfungen
        </h2>
        <p className="mb-5 max-w-prose text-sm text-tinte-leise">
          Nur für Prüfungen ohne Auftrag in der App. Erledigte Prüfaufträge zählen
          von selbst. Bleibt ein Feld leer, ist die erste Prüfung zum
          Vertragsbeginn fällig.
        </p>
        <div className="grid gap-5 sm:grid-cols-2">
          <Textfeld
            feld="letztePruefungNotlicht"
            label="Notlicht"
            type="date"
            max={heute}
            defaultValue={vorgaben?.letztePruefungNotlicht}
            fehler={fehler}
          />
          <Textfeld
            feld="letztePruefungStromkasten"
            label="Stromkasten"
            type="date"
            max={heute}
            defaultValue={vorgaben?.letztePruefungStromkasten}
            fehler={fehler}
          />
        </div>
      </fieldset>
      <Formularfuss
        speichert={speichert}
        text="Vertrag speichern"
        abbrechen={vorgaben ? `/vertraege/${vorgaben.vertragNr}` : `/kunden/${kundenNr}`}
      />
    </form>
  );
}
