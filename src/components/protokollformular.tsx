"use client";

import { useRef, useState } from "react";
import { meldeDefekt, speichereProtokoll } from "@/app/einsatz/aktionen";
import type { Feldfehler } from "@/lib/eingabe";
import { einheitlich } from "@/lib/zeilen";
import { Erfolg } from "./erfassung";
import { Fehlertext, fehlerbezug, Meldung, Pflicht, useFormular } from "./felder";

function Textbereich({
  feld,
  label,
  fehler,
  rows,
  wert,
  onWert,
}: {
  feld: string;
  label: string;
  fehler: Feldfehler;
  rows: number;
  wert: string;
  onWert: (wert: string) => void;
}) {
  return (
    <div>
      <label htmlFor={feld} className="label">
        {label} <Pflicht />
      </label>
      <textarea
        id={feld}
        name={feld}
        rows={rows}
        value={wert}
        onChange={({ target }) => onWert(target.value)}
        className="feld"
        {...fehlerbezug(feld, fehler)}
        aria-required
      />
      <Fehlertext feld={feld} text={fehler[feld]} />
    </div>
  );
}

export function Protokollformular({
  einsatzId,
  protokoll,
}: {
  einsatzId: number;
  protokoll: string;
}) {
  const [text, setText] = useState(protokoll);
  // Der Stand, auf dem die eigene Änderung aufbaut. Er bleibt stehen, auch wenn die Seite
  // zwischendurch neuere Daten bekommt, sonst ginge fremder Text unbemerkt verloren.
  const bisher = useRef(protokoll);
  const [gespeichert, setGespeichert] = useState(protokoll);
  const { fehler, meldung, erfolg, speichert, formular } = useFormular(
    async (vorher, daten) => {
      const stand = await speichereProtokoll(einsatzId, bisher.current, vorher, daten);
      if ("erfolg" in stand) {
        bisher.current = einheitlich(String(daten.get("protokoll")));
        setGespeichert(bisher.current);
      }
      return stand;
    },
  );
  const ungespeichert = einheitlich(text) !== gespeichert;
  return (
    <form {...formular} className="space-y-4">
      <Meldung text={meldung ?? fehler.auftrag} />
      <Textbereich
        feld="protokoll"
        label="Was wurde geprüft und gemacht?"
        rows={6}
        wert={text}
        onWert={setText}
        fehler={fehler}
      />
      <div className="flex flex-wrap items-center gap-4">
        <button
          type="submit"
          disabled={speichert}
          className={`knopf ${ungespeichert || !gespeichert ? "knopf-haupt" : "knopf-neben"}`}
        >
          {speichert ? "Wird gespeichert …" : "Protokoll speichern"}
        </button>
        {ungespeichert ? (
          <p className="text-sm text-tinte-leise">Noch nicht gespeichert</p>
        ) : (
          <Erfolg text={erfolg} />
        )}
      </div>
    </form>
  );
}

export function Defektformular({ einsatzId }: { einsatzId: number }) {
  const [text, setText] = useState("");
  const { fehler, meldung, erfolg, speichert, formular } = useFormular(
    async (vorher, daten) => {
      const stand = await meldeDefekt(einsatzId, vorher, daten);
      if ("erfolg" in stand) setText("");
      return stand;
    },
  );
  return (
    <form {...formular} className="space-y-4">
      <Meldung text={meldung ?? fehler.auftrag} />
      <Textbereich
        feld="defekt"
        label="Was ist defekt und wo?"
        rows={3}
        wert={text}
        onWert={setText}
        fehler={fehler}
      />
      <div className="flex flex-wrap items-center gap-4">
        <button type="submit" disabled={speichert} className="knopf knopf-neben">
          {speichert ? "Wird gespeichert …" : "Defekt melden"}
        </button>
        <Erfolg text={text ? undefined : erfolg} />
      </div>
    </form>
  );
}
