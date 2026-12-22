"use client";

import Link from "next/link";
import { useState } from "react";
import { entzieheZugang, setzeStartpasswort } from "@/app/mitarbeiter/aktionen";
import type { Zugangsstand } from "@/lib/mitarbeiter";
import { Aktionsknopf } from "./aktionsknopf";
import { Erfolg } from "./erfassung";
import { Meldung, Textfeld, useFormular } from "./felder";

const STAND: Record<Zugangsstand, string> = {
  eigenes: "Hat ein eigenes Passwort.",
  start: "Hat ein Startpasswort, aber noch kein eigenes.",
  keiner: "Kann sich noch nicht anmelden.",
};

/** Zugang einer Person, nur für den Inhaber. */
export function Zugangsbereich({
  mitarbeiterNr,
  name,
  stand,
  ich,
}: {
  mitarbeiterNr: number;
  name: string;
  stand: Zugangsstand;
  ich: boolean;
}) {
  const [fragt, setFragt] = useState(false);
  const { fehler, meldung, erfolg, speichert, formular } = useFormular(
    setzeStartpasswort.bind(null, mitarbeiterNr),
  );
  return (
    <section className="mt-12 max-w-3xl">
      <h2 className="mb-4 text-2xl font-semibold">Zugang</h2>
      <div className="karte space-y-6 p-5 wrap-anywhere sm:p-8">
        {ich ? (
          <p>
            Das bist du.{" "}
            <Link href="/passwort" className="textlink">
              Eigenes Passwort ändern
            </Link>
          </p>
        ) : (
          <>
            <p>{STAND[stand]}</p>
            <form {...formular} className="space-y-4">
              <Meldung text={meldung} />
              <Textfeld
                feld="startpasswort"
                label={stand === "keiner" ? "Startpasswort" : "Neues Startpasswort"}
                autoCapitalize="none"
                spellCheck={false}
                pflicht
                fehler={fehler}
              />
              <p className="text-sm text-tinte-leise">
                Mindestens 10 Zeichen. Sag es {name} persönlich, danach siehst du es
                nicht mehr. Bei der ersten Anmeldung wählt die Person ein eigenes.
              </p>
              <div className="flex flex-wrap items-center gap-4">
                <button type="submit" disabled={speichert} className="knopf knopf-neben">
                  {speichert ? "Wird gespeichert …" : "Startpasswort speichern"}
                </button>
                <Erfolg text={erfolg} />
              </div>
            </form>
            {stand !== "keiner" && (
              <div className="space-y-4 border-t border-linie pt-6">
                {fragt ? (
                  <>
                    <p role="alert" className="font-medium">
                      {name} den Zugang entziehen? Die Person ist dann sofort abgemeldet.
                    </p>
                    <div className="flex flex-wrap items-start gap-3">
                      <Aktionsknopf
                        aktion={() => entzieheZugang(mitarbeiterNr)}
                        text="Ja, entziehen"
                        stil="knopf bg-fehler text-white"
                      />
                      <button
                        type="button"
                        onClick={() => setFragt(false)}
                        className="knopf knopf-neben"
                      >
                        Behalten
                      </button>
                    </div>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => setFragt(true)}
                    className="knopf knopf-neben text-fehler"
                  >
                    Zugang entziehen
                  </button>
                )}
              </div>
            )}
          </>
        )}
      </div>
    </section>
  );
}
