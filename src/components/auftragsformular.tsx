"use client";

import Link from "next/link";
import {
  type InputHTMLAttributes,
  type ReactNode,
  startTransition,
  useActionState,
  useEffect,
  useRef,
  useState,
} from "react";
import { type Formularstand, speichereAuftrag } from "@/app/auftraege/aktionen";
import { AUFTRAGSARTEN, type Auftragsart, KUNDENTYPEN } from "@/lib/auswahl";
import { formatKundenNr } from "@/lib/format";
import type { KundeZurAuswahl } from "@/lib/kunden";
import { Fehlertext, Kundenauswahl, Pflicht } from "./kundenauswahl";

type Vorgaben = {
  auftragNr: number | null;
  kunde?: KundeZurAuswahl;
  auftragsart?: Auftragsart;
  beschreibung?: string;
  eingegangenAm: string;
  faelligAm?: string;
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
  const [{ fehler, meldung }, aktion, speichert] = useActionState<
    Formularstand,
    FormData
  >(speichereAuftrag.bind(null, vorgaben.auftragNr), { fehler: {} });
  const formular = useRef<HTMLFormElement>(null);
  const [kunde, setKunde] = useState(vorgaben.kunde);
  // Name des neuen Kunden. null heißt: Es wird ein bestehender Kunde gesucht.
  const [neuerName, setNeuerName] = useState<string | null>(null);

  // Nach einem Fehler springt die Eingabe zum ersten betroffenen Feld.
  useEffect(() => {
    formular.current
      ?.querySelector<HTMLElement>("[aria-invalid=true]")
      ?.focus();
  }, [fehler]);

  return (
    <form
      ref={formular}
      action={aktion}
      noValidate
      onSubmit={(ereignis) => {
        // Von Hand abgeschickt, weil React das Formular sonst danach leert.
        ereignis.preventDefault();
        const daten = new FormData(ereignis.currentTarget);
        startTransition(() => aktion(daten));
      }}
      className="max-w-3xl space-y-6"
    >
      {meldung && (
        <p role="alert" className="rounded-karte bg-fehler-hell px-5 py-4 text-fehler">
          {meldung}
        </p>
      )}

      <section className="karte p-5 sm:p-8">
        <h2 className="mb-5 text-2xl font-semibold">Kunde</h2>
        <input
          type="hidden"
          name="kundeModus"
          value={neuerName === null ? "bestehend" : "neu"}
        />
        {neuerName !== null ? (
          <div className="space-y-5">
            <Textfeld feld="name" label="Name" defaultValue={neuerName} autoFocus pflicht fehler={fehler} />
            <Textfeld
              feld="adresse"
              label="Adresse"
              placeholder="Straße, Hausnummer, PLZ, Ort"
              pflicht
              fehler={fehler}
            />
            <div className="grid gap-5 sm:grid-cols-2">
              <Auswahlknoepfe feld="kundentyp" label="Kundentyp" werte={KUNDENTYPEN} fehler={fehler} />
              <Textfeld feld="kundeSeit" label="Kunde seit" type="date" defaultValue={heute} pflicht fehler={fehler} />
            </div>
            <label className="flex min-h-11 w-fit items-center gap-3">
              <input type="checkbox" name="stammkunde" className="size-5 accent-kupfer" />
              Stammkunde
            </label>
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
            <button type="button" onClick={() => setKunde(undefined)} className="knopf knopf-neben">
              Anderen Kunden wählen
            </button>
          </div>
        ) : (
          <Kundenauswahl
            kunden={kunden}
            fehler={fehler.kundenNr}
            onWahl={setKunde}
            onNeu={setNeuerName}
          />
        )}
      </section>

      <section className="karte space-y-5 p-5 sm:p-8">
        <h2 className="text-2xl font-semibold">Auftrag</h2>
        <Auswahlknoepfe
          feld="auftragsart"
          label="Auftragsart"
          werte={AUFTRAGSARTEN}
          gewaehlt={vorgaben.auftragsart}
          fehler={fehler}
        />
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
        <div className="grid gap-5 sm:grid-cols-2">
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
        </div>
      </section>

      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" disabled={speichert} className="knopf knopf-haupt">
          {speichert ? "Wird gespeichert …" : "Auftrag speichern"}
        </button>
        <Link href={abbrechen} className="knopf knopf-neben">
          Abbrechen
        </Link>
        <p className="text-sm text-tinte-leise">
          <Pflicht /> Pflichtfeld
        </p>
      </div>
    </form>
  );
}

type Fehler = Formularstand["fehler"];

const fehlerbezug = (feld: string, fehler: Fehler) =>
  fehler[feld]
    ? { "aria-invalid": true, "aria-describedby": `${feld}-fehler` }
    : {};

function Textfeld({
  feld,
  label,
  pflicht = false,
  fehler,
  ...rest
}: {
  feld: string;
  label: string;
  pflicht?: boolean;
  fehler: Fehler;
} & InputHTMLAttributes<HTMLInputElement>) {
  return (
    <div>
      <label htmlFor={feld} className="label">
        {label} {pflicht && <Pflicht />}
      </label>
      <input
        id={feld}
        name={feld}
        autoComplete="off"
        aria-required={pflicht}
        className="feld tabular-nums"
        {...fehlerbezug(feld, fehler)}
        {...rest}
      />
      <Fehlertext feld={feld} text={fehler[feld]} />
    </div>
  );
}

function Auswahlknoepfe({
  feld,
  label,
  werte,
  gewaehlt,
  fehler,
}: {
  feld: string;
  label: ReactNode;
  werte: readonly string[];
  gewaehlt?: string;
  fehler: Fehler;
}) {
  return (
    <fieldset>
      <legend className="label">
        {label} <Pflicht />
      </legend>
      <div className="flex flex-wrap gap-2">
        {werte.map((wert) => (
          <label
            key={wert}
            className="flex min-h-11 cursor-pointer items-center rounded-feld border border-rand bg-white px-4 transition-colors hover:bg-stein has-checked:border-kupfer has-checked:bg-kupfer-hell has-checked:font-medium has-checked:text-kupfer-dunkel has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-kupfer has-aria-invalid:border-fehler"
          >
            <input
              type="radio"
              name={feld}
              value={wert}
              defaultChecked={wert === gewaehlt}
              className="sr-only"
              {...fehlerbezug(feld, fehler)}
            />
            {wert}
          </label>
        ))}
      </div>
      <Fehlertext feld={feld} text={fehler[feld]} />
    </fieldset>
  );
}
