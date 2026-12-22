"use client";

import { Eye, EyeOff } from "lucide-react";
import { useState } from "react";
import { anmelden, speichereEinrichtung } from "@/app/anmelden/aktionen";
import { waehlePasswort } from "@/app/passwort/aktionen";
import type { Feldfehler } from "@/lib/eingabe";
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
import { QUALIFIKATIONSWAHL } from "./mitarbeiterformular";

function Passwortfeld({
  feld,
  label,
  hinweis,
  autoComplete,
  fehler,
}: {
  feld: string;
  label: string;
  hinweis?: string;
  autoComplete: "current-password" | "new-password";
  fehler: Feldfehler;
}) {
  const [sichtbar, setSichtbar] = useState(false);
  const Icon = sichtbar ? EyeOff : Eye;
  return (
    <div>
      <label htmlFor={feld} className="label">
        {label} <Pflicht />
      </label>
      <div className="relative">
        <input
          id={feld}
          name={feld}
          type={sichtbar ? "text" : "password"}
          autoComplete={autoComplete}
          autoCapitalize="none"
          spellCheck={false}
          aria-required
          className="feld pr-12"
          {...fehlerbezug(feld, fehler)}
        />
        <button
          type="button"
          onClick={() => setSichtbar(!sichtbar)}
          aria-label={`${label} ${sichtbar ? "verbergen" : "anzeigen"}`}
          className="absolute inset-y-0 right-0 flex w-11 items-center justify-center rounded-feld text-tinte-leise hover:text-tinte"
        >
          <Icon aria-hidden className="size-5" />
        </button>
      </div>
      {hinweis && <p className="mt-1.5 text-sm text-tinte-leise">{hinweis}</p>}
      <Fehlertext feld={feld} text={fehler[feld]} />
    </div>
  );
}

function NeuesPasswort({ fehler }: { fehler: Feldfehler }) {
  return (
    <>
      <Passwortfeld
        feld="neu"
        label="Neues Passwort"
        hinweis="Mindestens 10 Zeichen. Gut zu merken sind drei Wörter hintereinander."
        autoComplete="new-password"
        fehler={fehler}
      />
      <Passwortfeld
        feld="wiederholung"
        label="Passwort wiederholen"
        autoComplete="new-password"
        fehler={fehler}
      />
    </>
  );
}

export function Anmeldeformular() {
  const { fehler, meldung, speichert, formular } = useFormular(anmelden);
  return (
    <form {...formular} className="space-y-6">
      <Meldung text={meldung} />
      <div className="karte space-y-5 p-5 sm:p-8">
        <Textfeld
          feld="name"
          label="Vor- und Nachname"
          autoComplete="username"
          autoCapitalize="words"
          pflicht
          fehler={fehler}
        />
        <Passwortfeld
          feld="passwort"
          label="Passwort"
          autoComplete="current-password"
          fehler={fehler}
        />
        <button type="submit" disabled={speichert} className="knopf knopf-haupt w-full">
          {speichert ? "Einen Moment …" : "Anmelden"}
        </button>
      </div>
      <p className="text-tinte-leise">
        Passwort vergessen? Der Inhaber gibt dir ein neues Startpasswort.
      </p>
    </form>
  );
}

/** Erster Start: Der Inhaber legt sich selbst an oder wählt sich aus. */
export function Einrichtung({ inhaber }: { inhaber: { wert: string; name: string }[] }) {
  const { fehler, meldung, speichert, formular } = useFormular(speichereEinrichtung);
  return (
    <form {...formular} className="space-y-6">
      <Meldung text={meldung} />
      <div className="karte space-y-5 p-5 sm:p-8">
        {inhaber.length > 0 ? (
          <Auswahlknoepfe
            feld="mitarbeiterNr"
            label="Inhaber"
            werte={inhaber}
            gewaehlt={inhaber[0].wert}
            fehler={fehler}
          />
        ) : (
          <>
            <Textfeld
              feld="name"
              label="Name des Inhabers"
              autoComplete="username"
              pflicht
              fehler={fehler}
            />
            <Auswahlknoepfe
              feld="qualifikation"
              label="Qualifikation"
              werte={QUALIFIKATIONSWAHL}
              gewaehlt="Meister"
              fehler={fehler}
            />
          </>
        )}
        <NeuesPasswort fehler={fehler} />
      </div>
      <Formularfuss speichert={speichert} text="App einrichten" />
    </form>
  );
}

export function Passwortformular({ name, erstes }: { name: string; erstes: boolean }) {
  const { fehler, meldung, speichert, formular } = useFormular(waehlePasswort);
  return (
    <form {...formular} className="space-y-6">
      <Meldung text={meldung} />
      <div className="karte space-y-5 p-5 sm:p-8">
        {/* Damit der Browser das neue Passwort bei der richtigen Person speichert. */}
        <input type="text" name="name" autoComplete="username" defaultValue={name} hidden readOnly />
        {!erstes && (
          <Passwortfeld
            feld="bisher"
            label="Bisheriges Passwort"
            autoComplete="current-password"
            fehler={fehler}
          />
        )}
        <NeuesPasswort fehler={fehler} />
      </div>
      <Formularfuss
        speichert={speichert}
        text="Passwort speichern"
        abbrechen={erstes ? undefined : "/plan"}
      />
    </form>
  );
}
