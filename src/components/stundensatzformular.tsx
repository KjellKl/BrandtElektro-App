"use client";

import { speichereSaetze } from "@/app/mitarbeiter/aktionen";
import { QUALIFIKATIONEN } from "@/lib/auswahl";
import { alsZahleneingabe } from "@/lib/format";
import type { Stundensaetze } from "@/lib/rechnungsregel";
import { Meldung, Textfeld, useFormular } from "./felder";

export function Stundensatzformular({ saetze }: { saetze: Stundensaetze }) {
  const { fehler, meldung, erfolg, speichert, formular } =
    useFormular(speichereSaetze);
  return (
    <form {...formular} className="karte space-y-5 p-5 sm:p-8">
      <Meldung text={meldung} />
      <p className="max-w-prose text-tinte-leise">
        So viel zahlt der Kunde je Arbeitsstunde. Neue Sätze gelten für alle
        Aufträge, die noch nicht abgerechnet sind.
      </p>
      <div className="grid items-start gap-5 sm:grid-cols-3">
        {QUALIFIKATIONEN.map((qualifikation) => {
          const satz = saetze[qualifikation];
          return (
            <Textfeld
              key={qualifikation}
              feld={qualifikation}
              label={`${qualifikation}, € je Stunde`}
              inputMode="decimal"
              defaultValue={
                satz === undefined ? undefined : alsZahleneingabe(satz / 100)
              }
              pflicht
              fehler={fehler}
            />
          );
        })}
      </div>
      <div className="flex flex-wrap items-center gap-4">
        <button type="submit" disabled={speichert} className="knopf knopf-haupt">
          {speichert ? "Wird gespeichert …" : "Stundensätze speichern"}
        </button>
        {erfolg && (
          <p role="status" className="text-sm font-medium text-gruen">
            {erfolg}
          </p>
        )}
      </div>
    </form>
  );
}
