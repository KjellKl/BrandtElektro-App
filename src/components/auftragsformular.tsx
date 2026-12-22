"use client";

import { useState } from "react";
import { speichereAuftrag } from "@/app/auftraege/aktionen";
import { AUFTRAGSARTEN, type Auftragsart } from "@/lib/auswahl";
import { formatKundenNr } from "@/lib/format";
import type { KundeZurAuswahl } from "@/lib/kunden";
import {
  Auswahlknoepfe,
  Fehlertext,
  fehlerbezug,
  Formularfuss,
  Meldung,
  Pflicht,
  Textfeld,
  useFormular,
} from "./felder";
import { Kundenfelder } from "./kundenfelder";
import { Suchauswahl } from "./suchauswahl";

type Vorgaben = {
  auftragNr: number | null;
  /** Bei Aufträgen aus einem Wartungsvertrag steht der Kunde fest. */
  vertragNr?: number | null;
  /** Auftragsart und Kosten gibt dann der Vertrag vor. */
  pruefauftrag?: boolean;
  kunde?: KundeZurAuswahl;
  auftragsart?: Auftragsart;
  beschreibung?: string;
  eingegangenAm: string;
  faelligAm?: string;
  geschaetzteKosten?: string;
  angebotUnterschrieben?: boolean;
};

export function Auftragsformular({
  kunden,
  vorgaben,
  heute,
  abbrechen,
}: {
  kunden: KundeZurAuswahl[];
  vorgaben: Vorgaben;
  heute: string;
  abbrechen: string;
}) {
  const { fehler, meldung, speichert, formular } = useFormular(
    speichereAuftrag.bind(null, vorgaben.auftragNr),
  );
  const [kunde, setKunde] = useState(vorgaben.kunde);
  // Name des neuen Kunden. null heißt: Es wird ein bestehender Kunde gesucht.
  const [neuerName, setNeuerName] = useState<string | null>(null);

  return (
    <form {...formular} className="max-w-3xl space-y-6">
      <Meldung text={meldung} />

      <section className="karte p-5 sm:p-8">
        <h2 className="mb-5 text-2xl font-semibold">Kunde</h2>
        <input
          type="hidden"
          name="kundeModus"
          value={neuerName === null ? "bestehend" : "neu"}
        />
        {neuerName !== null ? (
          <div className="space-y-5">
            <Kundenfelder
              vorgaben={{ name: neuerName, kundeSeit: heute }}
              fehler={fehler}
              autoFocus
            />
            <button type="button" onClick={() => setNeuerName(null)} className="textlink">
              Doch einen bestehenden Kunden wählen
            </button>
          </div>
        ) : kunde ? (
          <div className="flex flex-wrap items-center justify-between gap-4">
            <input type="hidden" name="kundenNr" value={kunde.kundenNr} />
            <div className="min-w-0 wrap-anywhere">
              <p className="text-lg font-medium">{kunde.name}</p>
              <p className="text-tinte-leise">{kunde.adresse}</p>
              <p className="text-sm text-tinte-leise tabular-nums">
                {formatKundenNr(kunde.kundenNr)}, {kunde.kundentyp}
              </p>
            </div>
            {!vorgaben.vertragNr && (
              <button type="button" onClick={() => setKunde(undefined)} className="knopf knopf-neben">
                Anderen Kunden wählen
              </button>
            )}
          </div>
        ) : (
          <Suchauswahl
            feld="kundenNr"
            label="Kunde suchen"
            platzhalter="Name, Adresse oder Kundennummer"
            eintraege={kunden.map((eintrag) => ({
              nr: eintrag.kundenNr,
              titel: eintrag.name,
              zusatz: eintrag.adresse,
              suchtext: formatKundenNr(eintrag.kundenNr),
            }))}
            neu={{ text: "Neuen Kunden anlegen", onNeu: setNeuerName }}
            fehler={fehler.kundenNr}
            onWahl={(nr) =>
              setKunde(kunden.find((eintrag) => eintrag.kundenNr === nr))
            }
          />
        )}
      </section>

      <section className="karte space-y-5 p-5 sm:p-8">
        <h2 className="text-2xl font-semibold">Auftrag</h2>
        {vorgaben.pruefauftrag ? (
          <p className="text-tinte-leise">
            <input type="hidden" name="auftragsart" value={vorgaben.auftragsart} />
            Prüfung aus dem Wartungsvertrag, durch die Jahrespauschale bezahlt.
          </p>
        ) : (
          <Auswahlknoepfe
            feld="auftragsart"
            label="Auftragsart"
            werte={AUFTRAGSARTEN}
            gewaehlt={vorgaben.auftragsart}
            fehler={fehler}
          />
        )}
        <div>
          <label htmlFor="beschreibung" className="label">
            Beschreibung <Pflicht />
          </label>
          <textarea
            id="beschreibung"
            name="beschreibung"
            rows={4}
            defaultValue={vorgaben.beschreibung}
            placeholder="Was ist zu tun?"
            className="feld"
            {...fehlerbezug("beschreibung", fehler)}
            aria-required
          />
          <Fehlertext feld="beschreibung" text={fehler.beschreibung} />
        </div>
        {vorgaben.angebotUnterschrieben && (
          <p className="rounded-feld bg-kupfer-hell px-4 py-3 text-kupfer-dunkel">
            Das Angebot ist unterschrieben. Änderst du Kunde, Auftragsart oder
            Beschreibung, verfallen die Unterschriften.
          </p>
        )}
        <div className="grid items-start gap-5 sm:grid-cols-3">
          <Textfeld
            feld="eingegangenAm"
            label="Eingegangen am"
            type="date"
            defaultValue={vorgaben.eingegangenAm}
            pflicht
            fehler={fehler}
          />
          <Textfeld
            feld="faelligAm"
            label="Fällig am"
            type="date"
            defaultValue={vorgaben.faelligAm}
            fehler={fehler}
          />
          {!vorgaben.pruefauftrag && (
            <Textfeld
              feld="geschaetzteKosten"
              label="Geschätzte Kosten in €"
              inputMode="decimal"
              placeholder="vor dem Einplanen nötig"
              defaultValue={vorgaben.geschaetzteKosten}
              fehler={fehler}
            />
          )}
        </div>
      </section>

      <Formularfuss
        speichert={speichert}
        text="Auftrag speichern"
        abbrechen={abbrechen}
      />
    </form>
  );
}
