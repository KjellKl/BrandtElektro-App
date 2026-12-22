"use client";

import { Plus } from "lucide-react";
import { type KeyboardEvent, useState } from "react";
import { formatKundenNr } from "@/lib/format";
import type { KundeZurAuswahl } from "@/lib/kunden";
import { passtZurSuche } from "@/lib/suche";

const HOECHSTENS = 6;

/** Kundensuche mit Vorschlägen. Die letzte Zeile legt den gesuchten Namen neu an. */
export function Kundenauswahl({
  kunden,
  fehler,
  onWahl,
  onNeu,
}: {
  kunden: KundeZurAuswahl[];
  fehler?: string;
  onWahl: (kunde: KundeZurAuswahl) => void;
  onNeu: (name: string) => void;
}) {
  const [suche, setSuche] = useState("");
  const [offen, setOffen] = useState(false);
  const [markiert, setMarkiert] = useState(0);

  const treffer = kunden.filter((kunde) =>
    passtZurSuche(suche.trim(), [
      kunde.name,
      kunde.adresse,
      formatKundenNr(kunde.kundenNr),
    ]),
  );
  const sichtbar = treffer.slice(0, HOECHSTENS);
  const uebernehmen = (index: number) =>
    index < sichtbar.length ? onWahl(sichtbar[index]) : onNeu(suche.trim());

  function taste(ereignis: KeyboardEvent) {
    const anzahl = sichtbar.length + 1;
    if (ereignis.key === "ArrowDown" || ereignis.key === "ArrowUp") {
      ereignis.preventDefault();
      if (!offen) return setOffen(true);
      const schritt = ereignis.key === "ArrowDown" ? 1 : -1;
      setMarkiert((markiert + schritt + anzahl) % anzahl);
    } else if (ereignis.key === "Enter") {
      // Enter wählt aus und schickt hier nie das Formular ab.
      ereignis.preventDefault();
      if (offen) uebernehmen(markiert);
    } else if (ereignis.key === "Escape") {
      setOffen(false);
    }
  }

  const zeile = (index: number) => ({
    id: `kunde-option-${index}`,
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
      <label htmlFor="kundenNr" className="label">
        Kunde suchen <Pflicht />
      </label>
      <input
        id="kundenNr"
        role="combobox"
        aria-expanded={offen}
        aria-controls="kunden-vorschlaege"
        aria-activedescendant={offen ? `kunde-option-${markiert}` : undefined}
        aria-autocomplete="list"
        aria-required
        aria-invalid={fehler ? true : undefined}
        aria-describedby={fehler ? "kundenNr-fehler" : undefined}
        autoComplete="off"
        placeholder="Name, Adresse oder Kundennummer"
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
      <Fehlertext feld="kundenNr" text={fehler} />
      {offen && (
        <ul
          id="kunden-vorschlaege"
          role="listbox"
          aria-label="Kunden"
          className="absolute top-full z-10 mt-1 max-h-96 w-full overflow-y-auto rounded-karte border border-linie bg-flaeche py-1 shadow-liste"
        >
          {sichtbar.map((kunde, index) => (
            <li key={kunde.kundenNr} {...zeile(index)}>
              <span className="block font-medium">{kunde.name}</span>
              <span className="block text-sm text-tinte-leise">
                {kunde.adresse}
              </span>
            </li>
          ))}
          {treffer.length > HOECHSTENS && (
            <li role="presentation" className="px-3 py-2 text-sm text-tinte-leise">
              {treffer.length - HOECHSTENS} weitere, tipp mehr vom Namen ein.
            </li>
          )}
          <li {...zeile(sichtbar.length)}>
            <span className="flex items-center gap-2 font-medium text-kupfer-dunkel">
              <Plus aria-hidden className="size-4 shrink-0" />
              {suche.trim() ? `„${suche.trim()}“ neu anlegen` : "Neuen Kunden anlegen"}
            </span>
          </li>
        </ul>
      )}
    </div>
  );
}

export function Pflicht() {
  return (
    <span aria-hidden className="text-fehler">
      *
    </span>
  );
}

export function Fehlertext({ feld, text }: { feld: string; text?: string }) {
  if (!text) return null;
  return (
    <p id={`${feld}-fehler`} className="mt-1.5 text-sm font-medium text-fehler">
      {text}
    </p>
  );
}
