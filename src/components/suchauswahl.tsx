"use client";

import { Plus } from "lucide-react";
import { type KeyboardEvent, useState } from "react";
import { passtZurSuche } from "@/lib/suche";
import { Fehlertext, Pflicht } from "./felder";

const HOECHSTENS = 6;

type Eintrag = { nr: number; titel: string; zusatz: string; suchtext: string };

/** Suchfeld mit Vorschlägen. Mit onNeu legt die letzte Zeile den gesuchten Text neu an. */
export function Suchauswahl({
  feld,
  label,
  platzhalter,
  eintraege,
  neu,
  fehler,
  onWahl,
}: {
  feld: string;
  label: string;
  platzhalter: string;
  eintraege: Eintrag[];
  neu?: { text: string; onNeu: (suche: string) => void };
  fehler?: string;
  onWahl: (nr: number) => void;
}) {
  const [suche, setSuche] = useState("");
  const [offen, setOffen] = useState(false);
  const [markiert, setMarkiert] = useState(0);
  const liste = `${feld}-vorschlaege`;

  const treffer = eintraege.filter((eintrag) =>
    passtZurSuche(suche.trim(), [eintrag.titel, eintrag.zusatz, eintrag.suchtext]),
  );
  const sichtbar = treffer.slice(0, HOECHSTENS);
  const anzahl = sichtbar.length + (neu ? 1 : 0);

  function uebernehmen(index: number) {
    if (index < sichtbar.length) onWahl(sichtbar[index].nr);
    else neu?.onNeu(suche.trim());
  }

  function taste(ereignis: KeyboardEvent) {
    if (ereignis.key === "ArrowDown" || ereignis.key === "ArrowUp") {
      ereignis.preventDefault();
      if (!offen) return setOffen(true);
      const schritt = ereignis.key === "ArrowDown" ? 1 : -1;
      if (anzahl > 0) setMarkiert((markiert + schritt + anzahl) % anzahl);
    } else if (ereignis.key === "Enter") {
      // Enter wählt aus und schickt hier nie das Formular ab.
      ereignis.preventDefault();
      if (offen) uebernehmen(markiert);
    } else if (ereignis.key === "Escape") {
      setOffen(false);
    }
  }

  const zeile = (index: number) => ({
    id: `${feld}-option-${index}`,
    role: "option",
    "aria-selected": index === markiert,
    onMouseEnter: () => setMarkiert(index),
    // Verhindert, dass das Suchfeld vor dem Klick den Fokus verliert und die Liste zugeht.
    onMouseDown: (ereignis: { preventDefault(): void }) =>
      ereignis.preventDefault(),
    onClick: () => uebernehmen(index),
    className: `cursor-pointer px-3 py-2.5 ${index === markiert ? "bg-stein" : ""}`,
  });

  return (
    <div className="relative">
      <label htmlFor={feld} className="label">
        {label} <Pflicht />
      </label>
      <input
        id={feld}
        role="combobox"
        aria-expanded={offen}
        aria-controls={liste}
        aria-activedescendant={
          offen && anzahl > 0 ? `${feld}-option-${markiert}` : undefined
        }
        aria-autocomplete="list"
        aria-required
        aria-invalid={fehler ? true : undefined}
        aria-describedby={fehler ? `${feld}-fehler` : undefined}
        autoComplete="off"
        placeholder={platzhalter}
        value={suche}
        onChange={(ereignis) => {
          setSuche(ereignis.target.value);
          setMarkiert(0);
          setOffen(true);
        }}
        onFocus={() => setOffen(true)}
        onClick={() => setOffen(true)}
        onBlur={() => setOffen(false)}
        onKeyDown={taste}
        className="feld"
      />
      <Fehlertext feld={feld} text={fehler} />
      {offen && (
        <ul
          id={liste}
          role="listbox"
          aria-label={label}
          className="absolute top-full z-10 mt-1 max-h-96 w-full overflow-y-auto rounded-karte border border-linie bg-flaeche py-1 shadow-liste"
        >
          {sichtbar.map((eintrag, index) => (
            <li key={eintrag.nr} {...zeile(index)}>
              <span className="block font-medium">{eintrag.titel}</span>
              <span className="block text-sm text-tinte-leise">
                {eintrag.zusatz}
              </span>
            </li>
          ))}
          {treffer.length === 0 && !neu && (
            <li role="presentation" className="px-3 py-2.5 text-tinte-leise">
              Nichts gefunden. Frag im Büro nach, ob es angelegt ist.
            </li>
          )}
          {treffer.length > HOECHSTENS && (
            <li role="presentation" className="px-3 py-2 text-sm text-tinte-leise">
              {treffer.length - HOECHSTENS} weitere, tipp mehr vom Namen ein.
            </li>
          )}
          {neu && (
            <li {...zeile(sichtbar.length)}>
              <span className="flex items-center gap-2 font-medium text-kupfer-dunkel">
                <Plus aria-hidden className="size-4 shrink-0" />
                {suche.trim() ? `„${suche.trim()}“ neu anlegen` : neu.text}
              </span>
            </li>
          )}
        </ul>
      )}
    </div>
  );
}
