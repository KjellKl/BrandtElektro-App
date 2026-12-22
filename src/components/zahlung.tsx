"use client";

import { nimmSchrittZurueck, speichereSchritt, speichereZahlung } from "@/app/rechnungen/aktionen";
import {
  type Mahnschritt,
  type Rechnungsstatus,
  rechnungsstatusname,
} from "@/lib/mahnregel";
import { Aktionsknopf } from "./aktionsknopf";
import { Meldung, Textfeld, useFormular } from "./felder";

export function Zahlungsformular({
  rechnungsNr,
  heute,
}: {
  rechnungsNr: number;
  heute: string;
}) {
  const { fehler, meldung, speichert, formular } = useFormular(
    speichereZahlung.bind(null, rechnungsNr),
  );
  return (
    <form {...formular} className="space-y-4">
      <Meldung text={meldung ?? fehler.rechnung} />
      <div className="max-w-56">
        <Textfeld
          feld="bezahltAm"
          label="Geld eingegangen am"
          type="date"
          max={heute}
          defaultValue={heute}
          pflicht
          fehler={fehler}
        />
      </div>
      <button type="submit" disabled={speichert} className="knopf knopf-neben">
        {speichert ? "Wird gespeichert …" : "Als bezahlt markieren"}
      </button>
    </form>
  );
}

export function SchrittKnopf({
  rechnungsNr,
  schritt,
}: {
  rechnungsNr: number;
  schritt: Mahnschritt;
}) {
  return (
    <Aktionsknopf
      aktion={() => speichereSchritt(rechnungsNr, schritt)}
      text={schritt === "Anwalt" ? "An Anwalt übergeben" : "Mahnung verschickt"}
      // Bei der Mahnung ist Drucken der erste Schritt, deshalb ist die Bestätigung dezenter.
      stil={`knopf ${schritt === "Anwalt" ? "knopf-haupt" : "knopf-neben"}`}
    />
  );
}

export function ZuruecknehmenKnopf({
  rechnungsNr,
  status,
}: {
  rechnungsNr: number;
  status: Rechnungsstatus;
}) {
  return (
    <Aktionsknopf
      // Neuer Status, neuer Knopf: So bleibt keine alte Meldung stehen.
      key={status}
      aktion={() => nimmSchrittZurueck(rechnungsNr, status)}
      text={`„${rechnungsstatusname(status)}“ zurücknehmen`}
      stil="textlink min-h-11"
    />
  );
}
