"use client";

import { useActionState } from "react";
import { sageAb, speichereEinsatz } from "@/app/plan/aktionen";
import type { Qualifikation } from "@/lib/auswahl";
import type { Formularstand } from "@/lib/eingabe";
import {
  Fehlertext,
  fehlerbezug,
  Formularfuss,
  Meldung,
  Pflicht,
  Textfeld,
  useFormular,
} from "./felder";

type Person = {
  mitarbeiterNr: number;
  name: string;
  qualifikation: Qualifikation | null;
};

export function Einsatzformular({
  ziel,
  personen,
  vorgaben,
  abbrechen,
}: {
  ziel: { auftragNr: number } | { einsatzId: number };
  personen: Person[];
  vorgaben: { datum: string; beginn: string; stunden: string; team: number[] };
  abbrechen: string;
}) {
  const { fehler, meldung, speichert, formular } = useFormular(
    speichereEinsatz.bind(null, ziel),
  );
  return (
    <>
      <form {...formular} className="space-y-6">
        <Meldung text={meldung} />
        <div className="karte space-y-6 p-5 sm:p-8">
          <div className="grid gap-5 sm:grid-cols-3">
            <Textfeld feld="datum" label="Tag" type="date" defaultValue={vorgaben.datum} pflicht fehler={fehler} />
            <Textfeld feld="beginn" label="Beginn" type="time" defaultValue={vorgaben.beginn} pflicht fehler={fehler} />
            <Textfeld
              feld="stunden"
              label="Dauer in Stunden"
              inputMode="decimal"
              placeholder="z. B. 2,5"
              defaultValue={vorgaben.stunden}
              pflicht
              fehler={fehler}
            />
          </div>
          <fieldset>
            <legend className="label">
              Team <Pflicht />
            </legend>
            <div className="grid gap-2 sm:grid-cols-2">
              {personen.map((person) => (
                <label key={person.mitarbeiterNr} className="wahlknopf py-2">
                  <input
                    type="checkbox"
                    name="team"
                    value={person.mitarbeiterNr}
                    defaultChecked={vorgaben.team.includes(person.mitarbeiterNr)}
                    className="size-5 shrink-0 accent-kupfer"
                    {...fehlerbezug("team", fehler)}
                  />
                  <span className="min-w-0 font-medium wrap-anywhere">
                    {person.name}
                  </span>
                  <span className="ml-auto text-sm">{person.qualifikation}</span>
                </label>
              ))}
            </div>
            <Fehlertext feld="team" text={fehler.team} />
          </fieldset>
        </div>
        <Formularfuss speichert={speichert} text="Einsatz speichern" abbrechen={abbrechen} />
      </form>
      {"einsatzId" in ziel && (
        <Absage einsatzId={ziel.einsatzId} tag={vorgaben.datum} />
      )}
    </>
  );
}

function Absage({ einsatzId, tag }: { einsatzId: number; tag: string }) {
  const [{ fehler, meldung }, absagen, laeuft] = useActionState<Formularstand>(
    () => sageAb(einsatzId, tag),
    { fehler: {} },
  );
  return (
    <form
      action={absagen}
      onSubmit={(ereignis) => {
        if (!confirm("Diesen Einsatz für das ganze Team absagen?")) {
          ereignis.preventDefault();
        }
      }}
      className="mt-10 space-y-3 border-t border-linie pt-6"
    >
      <Meldung text={meldung ?? fehler.team} />
      <button type="submit" disabled={laeuft} className="knopf knopf-neben text-fehler">
        {laeuft ? "Wird abgesagt …" : "Einsatz absagen"}
      </button>
    </form>
  );
}
