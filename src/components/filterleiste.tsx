"use client";

import { Search } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useTransition } from "react";

type Auswahl = { name: string; label: string; alle: string; werte: readonly string[] };

/** Suche und Filter. Der Stand steht in der Adresszeile, damit „Zurück“ ihn behält. */
export function Filterleiste({
  suchlabel,
  platzhalter,
  werte,
  auswahlen = [],
}: {
  suchlabel: string;
  platzhalter: string;
  werte: Record<string, string>;
  auswahlen?: Auswahl[];
}) {
  const router = useRouter();
  const pfad = usePathname();
  const formular = useRef<HTMLFormElement>(null);
  const warten = useRef<ReturnType<typeof setTimeout>>(undefined);
  const [laedt, starte] = useTransition();
  useEffect(() => () => clearTimeout(warten.current), []);

  // „Alle anzeigen“ und „Zurück“ ändern die Adresszeile, die Felder ziehen nach.
  // Wer gerade tippt, wird dabei nicht unterbrochen.
  const stand = JSON.stringify(werte);
  useEffect(() => {
    const form = formular.current;
    if (!form || form.contains(document.activeElement)) return;
    for (const [name, wert] of Object.entries<string>(JSON.parse(stand))) {
      const feld = form.elements.namedItem(name);
      if (feld instanceof HTMLInputElement || feld instanceof HTMLSelectElement) {
        feld.value = wert;
      }
    }
  }, [stand]);

  function anwenden() {
    clearTimeout(warten.current);
    if (!formular.current) return;
    const parameter = new URLSearchParams();
    for (const [name, wert] of new FormData(formular.current)) {
      if (typeof wert === "string" && wert.trim()) parameter.set(name, wert);
    }
    const ziel = parameter.size ? `${pfad}?${parameter}` : pfad;
    starte(() => router.replace(ziel, { scroll: false }));
  }

  return (
    <form
      ref={formular}
      role="search"
      aria-busy={laedt}
      onSubmit={(ereignis) => {
        ereignis.preventDefault();
        anwenden();
      }}
      className="mb-6 flex flex-col gap-3 sm:flex-row"
    >
      <div className="relative flex-1">
        <Search
          aria-hidden
          className="absolute top-3 left-3 size-5 text-tinte-leise"
        />
        <input
          type="search"
          name="suche"
          aria-label={suchlabel}
          placeholder={platzhalter}
          defaultValue={werte.suche}
          onChange={() => {
            clearTimeout(warten.current);
            warten.current = setTimeout(anwenden, 250);
          }}
          className="feld pl-10"
        />
      </div>
      {auswahlen.map((auswahl) => (
        <select
          key={auswahl.name}
          name={auswahl.name}
          aria-label={auswahl.label}
          defaultValue={werte[auswahl.name] ?? ""}
          onChange={anwenden}
          className="feld sm:w-48"
        >
          <option value="">{auswahl.alle}</option>
          {auswahl.werte.map((wert) => (
            <option key={wert}>{wert}</option>
          ))}
        </select>
      ))}
    </form>
  );
}
