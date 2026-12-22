"use client";

import { useState } from "react";
import { entferneWerkzeug, speichereWerkzeug } from "@/app/werkzeug/aktionen";
import { Aktionsknopf } from "./aktionsknopf";
import {
  Fehlertext,
  fehlerbezug,
  Formularfuss,
  Meldung,
  Pflicht,
  Textfeld,
  useFormular,
} from "./felder";

type Vorgaben = {
  werkzeugNr: number;
  bezeichnung: string;
  mitarbeiterNr: number | null;
};

export function Werkzeugformular({
  vorgaben,
  personen = [],
}: {
  vorgaben?: Vorgaben;
  personen?: { mitarbeiterNr: number; name: string }[];
}) {
  const { fehler, meldung, speichert, formular } = useFormular(
    speichereWerkzeug.bind(
      null,
      vorgaben
        ? { werkzeugNr: vorgaben.werkzeugNr, mitarbeiterNr: vorgaben.mitarbeiterNr }
        : null,
    ),
  );
  return (
    <form {...formular} className="max-w-3xl space-y-6">
      <Meldung text={meldung} />
      <div className="karte space-y-5 p-5 sm:p-8">
        <Textfeld
          feld="bezeichnung"
          label="Bezeichnung"
          placeholder="z. B. Bohrhammer 1"
          defaultValue={vorgaben?.bezeichnung}
          pflicht
          fehler={fehler}
        />
        {vorgaben ? (
          <div>
            <label htmlFor="mitarbeiterNr" className="label">
              Wo ist es? <Pflicht />
            </label>
            <select
              id="mitarbeiterNr"
              name="mitarbeiterNr"
              defaultValue={vorgaben.mitarbeiterNr ?? ""}
              className="feld"
              {...fehlerbezug("mitarbeiterNr", fehler)}
            >
              <option value="">In der Werkstatt</option>
              {personen.map(({ mitarbeiterNr, name }) => (
                <option key={mitarbeiterNr} value={mitarbeiterNr}>
                  Im Bus bei {name}
                </option>
              ))}
            </select>
            <Fehlertext feld="mitarbeiterNr" text={fehler.mitarbeiterNr} />
          </div>
        ) : (
          <p className="text-sm text-tinte-leise">
            Neues Werkzeug liegt zuerst in der Werkstatt. Hast du mehrere gleiche,
            leg jedes einzeln an.
          </p>
        )}
      </div>
      <Formularfuss speichert={speichert} text="Werkzeug speichern" abbrechen="/werkzeug" />
    </form>
  );
}

/** Löscht erst nach einer zweiten Bestätigung, weil es sich nicht zurücknehmen lässt. */
export function WerkzeugEntfernen({ werkzeugNr, bezeichnung }: Omit<Vorgaben, "mitarbeiterNr">) {
  const [fragt, setFragt] = useState(false);
  return (
    <section className="mt-10 max-w-3xl">
      <h2 className="mb-4 text-2xl font-semibold">Aus der Liste nehmen</h2>
      <div className="karte space-y-4 p-5 wrap-anywhere sm:p-8">
        {fragt ? (
          <>
            <p role="alert" className="font-medium">
              „{bezeichnung}“ endgültig löschen? Das lässt sich nicht zurücknehmen.
            </p>
            <div className="flex flex-wrap items-start gap-3">
              <Aktionsknopf
                aktion={() => entferneWerkzeug(werkzeugNr)}
                text="Endgültig löschen"
                stil="knopf bg-fehler text-white"
              />
              <button type="button" onClick={() => setFragt(false)} className="knopf knopf-neben">
                Behalten
              </button>
            </div>
          </>
        ) : (
          <>
            <p className="text-tinte-leise">
              Für Werkzeug, das kaputt oder verloren ist.
            </p>
            <button
              type="button"
              onClick={() => setFragt(true)}
              className="knopf knopf-neben text-fehler"
            >
              Werkzeug löschen
            </button>
          </>
        )}
      </div>
    </section>
  );
}
