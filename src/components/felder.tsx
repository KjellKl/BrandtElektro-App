"use client";

import Link from "next/link";
import {
  type InputHTMLAttributes,
  startTransition,
  type SubmitEvent,
  useActionState,
  useEffect,
  useRef,
} from "react";
import type { Feldfehler, Formularstand } from "@/lib/eingabe";

type Aktion = (vorher: Formularstand, daten: FormData) => Promise<Formularstand>;

/** Schickt ein Formular ab, behält die Eingaben und springt bei Fehlern zum ersten Feld. */
export function useFormular(aktion: Aktion) {
  const [{ fehler, meldung, erfolg }, ausfuehren, speichert] = useActionState<
    Formularstand,
    FormData
  >(aktion, { fehler: {} });
  const ref = useRef<HTMLFormElement>(null);

  useEffect(() => {
    ref.current?.querySelector<HTMLElement>("[aria-invalid=true]")?.focus();
  }, [fehler]);

  const formular = {
    ref,
    action: ausfuehren,
    noValidate: true,
    onSubmit: (ereignis: SubmitEvent<HTMLFormElement>) => {
      // Von Hand abgeschickt, weil React das Formular sonst danach leert.
      ereignis.preventDefault();
      const knopf = ereignis.nativeEvent.submitter;
      const daten = new FormData(ereignis.currentTarget, knopf);
      startTransition(() => ausfuehren(daten));
    },
  };
  return { fehler, meldung, erfolg, speichert, formular };
}

export function Meldung({ text }: { text?: string }) {
  if (!text) return null;
  return (
    <p role="alert" className="rounded-karte bg-fehler-hell px-5 py-4 text-fehler">
      {text}
    </p>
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

export const fehlerbezug = (feld: string, fehler: Feldfehler) =>
  fehler[feld]
    ? { "aria-invalid": true, "aria-describedby": `${feld}-fehler` }
    : {};

export function Textfeld({
  feld,
  label,
  pflicht = false,
  fehler,
  id = feld,
  ...rest
}: {
  feld: string;
  label: string;
  pflicht?: boolean;
  fehler: Feldfehler;
} & InputHTMLAttributes<HTMLInputElement>) {
  return (
    <div>
      <label htmlFor={id} className="label">
        {label} {pflicht && <Pflicht />}
      </label>
      <input
        id={id}
        name={feld}
        autoComplete="off"
        aria-required={pflicht}
        className="feld tabular-nums"
        aria-invalid={fehler[feld] ? true : undefined}
        aria-describedby={fehler[feld] ? `${id}-fehler` : undefined}
        {...rest}
      />
      <Fehlertext feld={id} text={fehler[feld]} />
    </div>
  );
}

type Wahl = string | { wert: string; name: string };

export function Auswahlknoepfe({
  feld,
  label,
  werte,
  gewaehlt,
  fehler,
}: {
  feld: string;
  label: string;
  werte: readonly Wahl[];
  gewaehlt?: string;
  fehler: Feldfehler;
}) {
  return (
    <fieldset>
      <legend className="label">
        {label} <Pflicht />
      </legend>
      <div className="flex flex-wrap gap-2">
        {werte.map((wahl) => {
          const { wert, name } =
            typeof wahl === "string" ? { wert: wahl, name: wahl } : wahl;
          return (
            <label key={wert} className="wahlknopf">
              <input
                type="radio"
                name={feld}
                value={wert}
                defaultChecked={wert === gewaehlt}
                className="sr-only"
                {...fehlerbezug(feld, fehler)}
              />
              {name}
            </label>
          );
        })}
      </div>
      <Fehlertext feld={feld} text={fehler[feld]} />
    </fieldset>
  );
}

export function Formularfuss({
  speichert,
  text,
  abbrechen,
}: {
  speichert: boolean;
  text: string;
  abbrechen?: string;
}) {
  return (
    <div className="flex flex-wrap items-center gap-3">
      <button type="submit" disabled={speichert} className="knopf knopf-haupt">
        {speichert ? "Wird gespeichert …" : text}
      </button>
      {abbrechen && (
        <Link href={abbrechen} className="knopf knopf-neben">
          Abbrechen
        </Link>
      )}
      <p className="text-sm text-tinte-leise">
        <Pflicht /> Pflichtfeld
      </p>
    </div>
  );
}
