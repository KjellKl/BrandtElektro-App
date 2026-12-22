"use client";

import { speichereMitarbeiter } from "@/app/mitarbeiter/aktionen";
import { richteEin } from "@/app/anmelden/aktionen";
import {
  QUALIFIKATIONEN,
  type Qualifikation,
  ROLLEN,
  type Rolle,
  rollenname,
} from "@/lib/auswahl";
import {
  Auswahlknoepfe,
  Formularfuss,
  Meldung,
  Textfeld,
  useFormular,
} from "./felder";

const QUALIFIKATIONSWAHL = [
  ...QUALIFIKATIONEN,
  { wert: "", name: "Keine, wird nicht eingeplant" },
];

export function Mitarbeiterformular({
  vorgaben,
}: {
  vorgaben?: {
    mitarbeiterNr: number;
    name: string;
    rolle: Rolle;
    qualifikation: Qualifikation | null;
  };
}) {
  const { fehler, meldung, speichert, formular } = useFormular(
    speichereMitarbeiter.bind(null, vorgaben?.mitarbeiterNr ?? null),
  );
  return (
    <form {...formular} className="max-w-3xl space-y-6">
      <Meldung text={meldung} />
      <div className="karte space-y-5 p-5 sm:p-8">
        <Textfeld feld="name" label="Name" defaultValue={vorgaben?.name} pflicht fehler={fehler} />
        <Auswahlknoepfe
          feld="rolle"
          label="Rolle"
          werte={ROLLEN.map((rolle) => ({ wert: rolle, name: rollenname(rolle) }))}
          gewaehlt={vorgaben?.rolle}
          fehler={fehler}
        />
        <Auswahlknoepfe
          feld="qualifikation"
          label="Qualifikation"
          werte={QUALIFIKATIONSWAHL}
          gewaehlt={vorgaben && (vorgaben.qualifikation ?? "")}
          fehler={fehler}
        />
      </div>
      <Formularfuss speichert={speichert} text="Mitarbeiter speichern" abbrechen="/mitarbeiter" />
    </form>
  );
}

/** Erster Start: Der Inhaber legt sich selbst an. */
export function Einrichtung() {
  const { fehler, meldung, speichert, formular } = useFormular(richteEin);
  return (
    <form {...formular} className="space-y-6">
      <Meldung text={meldung} />
      <div className="karte space-y-5 p-5 sm:p-8">
        <Textfeld feld="name" label="Name des Inhabers" pflicht fehler={fehler} />
        <Auswahlknoepfe
          feld="qualifikation"
          label="Qualifikation"
          werte={QUALIFIKATIONSWAHL}
          gewaehlt="Meister"
          fehler={fehler}
        />
      </div>
      <Formularfuss speichert={speichert} text="App einrichten" />
    </form>
  );
}
