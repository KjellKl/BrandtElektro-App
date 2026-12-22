"use client";

import { useState } from "react";
import { speicherePruefauftrag } from "@/app/vertraege/aktionen";
import { type Pruefart, pruefbeschreibung } from "@/lib/pruefregel";
import {
  Fehlertext,
  fehlerbezug,
  Formularfuss,
  Meldung,
  Pflicht,
  useFormular,
} from "./felder";

export function Pruefauftragsformular({
  vertragNr,
  pruefungen,
}: {
  vertragNr: number;
  pruefungen: { art: Pruefart; name: string; faellig: string; stehtAn: boolean }[];
}) {
  const { fehler, meldung, speichert, formular } = useFormular(
    speicherePruefauftrag.bind(null, vertragNr),
  );
  const [arten, setArten] = useState(
    pruefungen.filter((pruefung) => pruefung.stehtAn).map(({ art }) => art),
  );
  // Der Vorschlag folgt der Auswahl, bis jemand den Text selbst ändert.
  const [eigenerText, setEigenerText] = useState<string | null>(null);
  return (
    <form {...formular} className="max-w-3xl space-y-6">
      <Meldung text={meldung} />
      <div className="karte space-y-5 p-5 sm:p-8">
        <fieldset>
          <legend className="label">
            Was wird geprüft? <Pflicht />
          </legend>
          <div className="flex flex-wrap gap-2">
            {pruefungen.map(({ art, name, faellig }) => (
              <label key={art} className="wahlknopf">
                <input
                  type="checkbox"
                  name={art}
                  checked={arten.includes(art)}
                  onChange={({ target }) =>
                    setArten((bisher) =>
                      target.checked
                        ? [...bisher, art]
                        : bisher.filter((andere) => andere !== art),
                    )
                  }
                  className="sr-only"
                  {...fehlerbezug("pruefungen", fehler)}
                />
                {name}, fällig am {faellig}
              </label>
            ))}
          </div>
          <Fehlertext feld="pruefungen" text={fehler.pruefungen} />
        </fieldset>
        <div>
          <label htmlFor="beschreibung" className="label">
            Beschreibung <Pflicht />
          </label>
          <textarea
            id="beschreibung"
            name="beschreibung"
            rows={3}
            value={eigenerText ?? (arten.length > 0 ? pruefbeschreibung(arten) : "")}
            onChange={({ target }) => setEigenerText(target.value)}
            className="feld"
            {...fehlerbezug("beschreibung", fehler)}
            aria-required
          />
          <Fehlertext feld="beschreibung" text={fehler.beschreibung} />
        </div>
        <p className="max-w-prose text-sm text-tinte-leise">
          Fällig wird der Auftrag mit der frühesten gewählten Prüfung. Er ist mit
          der Jahrespauschale bezahlt und bekommt keine eigene Rechnung.
        </p>
      </div>
      <Formularfuss
        speichert={speichert}
        text="Prüfauftrag anlegen"
        abbrechen={`/vertraege/${vertragNr}`}
      />
    </form>
  );
}
