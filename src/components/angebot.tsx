"use client";

import { CircleCheck, CircleDashed } from "lucide-react";
import { useState } from "react";
import {
  speichereBetrag,
  unterschreibe,
} from "@/app/auftraege/angebot-aktionen";
import type { Unterzeichner } from "@/lib/angebote";
import { alsZahleneingabe } from "@/lib/format";
import { Aktionsknopf } from "./aktionsknopf";
import { Meldung, Textfeld, useFormular } from "./felder";

export function Betragsformular({
  auftragNr,
  betrag,
  neu,
  onFertig,
}: {
  auftragNr: number;
  betrag: number | null;
  neu: boolean;
  onFertig?: () => void;
}) {
  const { fehler, meldung, speichert, formular } = useFormular(
    async (vorher, daten) => {
      const stand = await speichereBetrag(auftragNr, vorher, daten);
      if (stand.erfolg) onFertig?.();
      return stand;
    },
  );
  return (
    <form {...formular} className="max-w-sm space-y-4">
      <Meldung text={meldung} />
      <Textfeld
        feld="betrag"
        label="Angebotsbetrag in €"
        inputMode="decimal"
        placeholder="z. B. 1850,50"
        defaultValue={betrag === null ? undefined : alsZahleneingabe(betrag / 100)}
        pflicht
        fehler={fehler}
      />
      <div className="flex flex-wrap gap-3">
        <button type="submit" disabled={speichert} className="knopf knopf-haupt">
          {speichert
            ? "Wird gespeichert …"
            : neu
              ? "Angebot erstellen"
              : "Betrag speichern"}
        </button>
        {onFertig && (
          <button type="button" onClick={onFertig} className="knopf knopf-neben">
            Abbrechen
          </button>
        )}
      </div>
    </form>
  );
}

/** Klappt das Formular zum Ändern des Betrags auf und warnt, wenn Unterschriften verfallen. */
export function BetragAendern({
  auftragNr,
  betrag,
  unterschrieben,
}: {
  auftragNr: number;
  betrag: number;
  unterschrieben: boolean;
}) {
  const [offen, setOffen] = useState(false);
  if (!offen) {
    return (
      <button type="button" onClick={() => setOffen(true)} className="knopf knopf-neben">
        Betrag ändern
      </button>
    );
  }
  return (
    <div className="w-full space-y-4">
      {unterschrieben && (
        <p className="text-tinte-leise">
          Mit einem neuen Betrag verfallen die Unterschriften.
        </p>
      )}
      <Betragsformular
        auftragNr={auftragNr}
        betrag={betrag}
        neu={false}
        onFertig={() => setOffen(false)}
      />
    </div>
  );
}

export function Unterschrift({
  auftragNr,
  wer,
  betrag,
  unterschrieben,
  erlaubt,
}: {
  auftragNr: number;
  wer: Unterzeichner;
  betrag: number;
  unterschrieben: boolean;
  /** Ob die Person diese Unterschrift setzen oder zurücknehmen darf. */
  erlaubt: boolean;
}) {
  const name = wer === "kunde" ? "Kunde" : "Inhaber";
  const Icon = unterschrieben ? CircleCheck : CircleDashed;
  return (
    <li className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 py-3">
      <span className="flex min-h-11 items-center gap-2.5">
        <Icon
          aria-hidden
          className={`size-5 shrink-0 ${unterschrieben ? "text-gruen" : "text-tinte-leise"}`}
        />
        {name}: {unterschrieben ? "unterschrieben" : "Unterschrift fehlt"}
      </span>
      {erlaubt && (
        <Aktionsknopf
          // Neuer Zustand, neuer Knopf: So bleibt keine alte Meldung stehen.
          key={`${unterschrieben}-${betrag}`}
          aktion={() => unterschreibe(auftragNr, wer, !unterschrieben, betrag)}
          text={
            unterschrieben
              ? "Zurücknehmen"
              : wer === "kunde"
                ? "Kunde hat unterschrieben"
                : "Als Inhaber unterschreiben"
          }
          stil={
            unterschrieben
              ? "textlink min-h-11"
              : `knopf ${wer === "inhaber" ? "knopf-haupt" : "knopf-neben"}`
          }
        />
      )}
    </li>
  );
}

export function DruckenKnopf() {
  return (
    <button type="button" onClick={() => window.print()} className="knopf knopf-haupt">
      Drucken oder als PDF speichern
    </button>
  );
}
