"use client";

import { speichereMaterial } from "@/app/material/aktionen";
import { formatZahl } from "@/lib/format";
import { Formularfuss, Meldung, Textfeld, useFormular } from "./felder";

export function Materialformular({
  vorgaben,
}: {
  vorgaben?: {
    materialNr: number;
    bezeichnung: string;
    einheit: string;
    einkaufspreis: number;
    lagerbestand: number;
  };
}) {
  const { fehler, meldung, speichert, formular } = useFormular(
    speichereMaterial.bind(
      null,
      vorgaben
        ? {
            materialNr: vorgaben.materialNr,
            lagerbestand: vorgaben.lagerbestand,
          }
        : null,
    ),
  );
  // Ohne Tausenderpunkt, sonst ließe sich der Wert nicht unverändert speichern.
  const alsEingabe = (zahl?: number) =>
    zahl === undefined ? undefined : formatZahl(zahl).replaceAll(".", "");

  return (
    <form {...formular} className="max-w-3xl space-y-6">
      <Meldung text={meldung} />
      <div className="karte space-y-5 p-5 sm:p-8">
        <Textfeld feld="bezeichnung" label="Bezeichnung" defaultValue={vorgaben?.bezeichnung} pflicht fehler={fehler} />
        <div className="grid gap-5 sm:grid-cols-3">
          <Textfeld
            feld="einheit"
            label="Einheit"
            list="einheiten"
            placeholder="Stück, m, Rolle"
            defaultValue={vorgaben?.einheit}
            pflicht
            fehler={fehler}
          />
          <datalist id="einheiten">
            {["Stück", "m", "Rolle", "Packung"].map((einheit) => (
              <option key={einheit} value={einheit} />
            ))}
          </datalist>
          <Textfeld
            feld="einkaufspreis"
            label="Einkaufspreis je Einheit in €"
            inputMode="decimal"
            placeholder="z. B. 12,50"
            defaultValue={alsEingabe(vorgaben && vorgaben.einkaufspreis / 100)}
            pflicht
            fehler={fehler}
          />
          <Textfeld
            feld="lagerbestand"
            label="Lagerbestand"
            defaultValue={alsEingabe(vorgaben?.lagerbestand)}
            pflicht
            fehler={fehler}
          />
        </div>
      </div>
      <Formularfuss speichert={speichert} text="Material speichern" abbrechen="/material" />
    </form>
  );
}
