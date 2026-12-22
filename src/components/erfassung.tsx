"use client";

import { Pencil } from "lucide-react";
import { useActionState, useState } from "react";
import {
  entferneMaterial,
  erledige,
  fuegeMaterialHinzu,
  oeffneWieder,
  speichereMenge,
  speichereStunden,
} from "@/app/einsatz/aktionen";
import type { Formularstand } from "@/lib/eingabe";
import { formatMaterialNr, formatZahl } from "@/lib/format";
import type { MaterialZurAuswahl } from "@/lib/material";
import { Meldung, Textfeld, useFormular } from "./felder";
import { Suchauswahl } from "./suchauswahl";

function Erfolg({ text }: { text?: string }) {
  return (
    <p role="status" className="text-sm font-medium text-gruen">
      {text}
    </p>
  );
}

export function Stundenformular({
  einsatzId,
  stunden,
  erfasst,
}: {
  einsatzId: number;
  stunden: number;
  erfasst: boolean;
}) {
  const { fehler, meldung, erfolg, speichert, formular } = useFormular(
    speichereStunden.bind(null, einsatzId),
  );
  return (
    <form {...formular} className="space-y-4">
      <Meldung text={meldung ?? fehler.auftrag} />
      <Textfeld
        feld="stunden"
        label="Gearbeitete Stunden"
        inputMode="decimal"
        defaultValue={formatZahl(stunden)}
        pflicht
        fehler={fehler}
      />
      <div className="flex flex-wrap items-center gap-4">
        <button
          type="submit"
          disabled={speichert}
          className={`knopf ${erfasst ? "knopf-neben" : "knopf-haupt"}`}
        >
          {speichert
            ? "Wird gespeichert …"
            : erfasst
              ? "Stunden korrigieren"
              : "Stunden speichern"}
        </button>
        <Erfolg text={erfolg} />
      </div>
    </form>
  );
}

export function MaterialHinzufuegen({
  einsatzId,
  auswahl,
}: {
  einsatzId: number;
  auswahl: MaterialZurAuswahl[];
}) {
  const [material, setMaterial] = useState<MaterialZurAuswahl>();
  const { fehler, meldung, erfolg, speichert, formular } = useFormular(
    async (vorher, daten) => {
      const stand = await fuegeMaterialHinzu(einsatzId, vorher, daten);
      if ("erfolg" in stand) setMaterial(undefined);
      return stand;
    },
  );
  return (
    <form {...formular} className="space-y-4">
      <Meldung text={meldung ?? fehler.auftrag} />
      {material ? (
        <>
          <input type="hidden" name="materialNr" value={material.materialNr} />
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="min-w-0 text-lg font-medium wrap-anywhere">
              {material.bezeichnung}
            </p>
            <button type="button" onClick={() => setMaterial(undefined)} className="textlink">
              Anderes Material
            </button>
          </div>
          <Textfeld
            feld="menge"
            label={`Menge in ${material.einheit}`}
            inputMode="decimal"
            autoFocus
            pflicht
            fehler={fehler}
          />
          <button type="submit" disabled={speichert} className="knopf knopf-haupt">
            {speichert ? "Wird gespeichert …" : "Material speichern"}
          </button>
        </>
      ) : (
        <Suchauswahl
          feld="materialNr"
          label="Material suchen"
          platzhalter="Bezeichnung oder Nummer"
          eintraege={auswahl.map((eintrag) => ({
            nr: eintrag.materialNr,
            titel: eintrag.bezeichnung,
            zusatz: eintrag.einheit,
            suchtext: formatMaterialNr(eintrag.materialNr),
          }))}
          onWahl={(nr) =>
            setMaterial(auswahl.find((eintrag) => eintrag.materialNr === nr))
          }
        />
      )}
      <Erfolg text={material ? undefined : erfolg} />
    </form>
  );
}

type Posten = {
  verbrauchId: number;
  menge: number;
  material: { bezeichnung: string; einheit: string };
};

/** Eine Zeile verbautes Material. „Ändern“ klappt Menge und Entfernen auf. */
export function Materialzeile({
  einsatzId,
  posten,
  aenderbar,
}: {
  einsatzId: number;
  posten: Posten;
  aenderbar: boolean;
}) {
  const [offen, setOffen] = useState(false);
  const { material, menge, verbrauchId } = posten;
  return (
    <li className="py-3">
      <div className="flex items-center justify-between gap-4">
        <p className="min-w-0 wrap-anywhere">{material.bezeichnung}</p>
        <div className="flex shrink-0 items-center gap-2">
          <p className="font-medium tabular-nums">
            {formatZahl(menge)} {material.einheit}
          </p>
          {aenderbar && (
            <button
              type="button"
              aria-expanded={offen}
              aria-label={`${material.bezeichnung} ändern`}
              onClick={() => setOffen(!offen)}
              className="flex size-11 items-center justify-center rounded-feld hover:bg-stein"
            >
              <Pencil aria-hidden className="size-4" />
            </button>
          )}
        </div>
      </div>
      {offen && aenderbar && (
        <Mengenformular
          einsatzId={einsatzId}
          posten={{ ...posten, verbrauchId }}
          onFertig={() => setOffen(false)}
        />
      )}
    </li>
  );
}

function Mengenformular({
  einsatzId,
  posten,
  onFertig,
}: {
  einsatzId: number;
  posten: Posten;
  onFertig: () => void;
}) {
  const { verbrauchId, menge, material } = posten;
  const { fehler, meldung, speichert, formular } = useFormular(
    async (vorher, daten) => {
      const stand = daten.has("entfernen")
        ? await entferneMaterial(einsatzId, verbrauchId)
        : await speichereMenge(einsatzId, verbrauchId, vorher, daten);
      if ("erfolg" in stand) onFertig();
      return stand;
    },
  );
  return (
    <form {...formular} className="mt-2 space-y-4 rounded-feld bg-stein p-4">
      <Meldung text={meldung ?? fehler.auftrag} />
      <Textfeld
        feld="menge"
        id={`menge-${verbrauchId}`}
        label={`Neue Menge in ${material.einheit}`}
        inputMode="decimal"
        defaultValue={formatZahl(menge).replaceAll(".", "")}
        autoFocus
        pflicht
        fehler={fehler}
      />
      <div className="flex flex-wrap gap-3">
        <button type="submit" disabled={speichert} className="knopf knopf-haupt">
          Menge speichern
        </button>
        <button
          type="submit"
          name="entfernen"
          value="ja"
          disabled={speichert}
          className="knopf knopf-neben text-fehler"
        >
          Entfernen
        </button>
      </div>
    </form>
  );
}

/** Ein einzelner Knopf mit Meldung, z. B. „Auftrag erledigt“. */
function Aktionsknopf({
  aktion,
  text,
  haupt = false,
}: {
  aktion: () => Promise<Formularstand>;
  text: string;
  haupt?: boolean;
}) {
  const [{ fehler, meldung }, ausfuehren, laeuft] =
    useActionState<Formularstand>(aktion, { fehler: {} });
  return (
    <form action={ausfuehren} className="space-y-4">
      <Meldung text={meldung ?? fehler.auftrag} />
      <button
        type="submit"
        disabled={laeuft}
        className={`knopf ${haupt ? "knopf-haupt" : "knopf-neben"}`}
      >
        {laeuft ? "Einen Moment …" : text}
      </button>
    </form>
  );
}

export function ErledigtKnopf({ einsatzId }: { einsatzId: number }) {
  return <Aktionsknopf aktion={() => erledige(einsatzId)} text="Auftrag erledigt" haupt />;
}

export function WiederOeffnenKnopf({ auftragNr }: { auftragNr: number }) {
  return <Aktionsknopf aktion={() => oeffneWieder(auftragNr)} text="Wieder öffnen" />;
}
