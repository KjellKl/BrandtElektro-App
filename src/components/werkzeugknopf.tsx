"use client";

import { useActionState } from "react";
import { gibWerkzeugZurueck, nimmWerkzeug } from "@/app/werkzeug/aktionen";
import type { Formularstand } from "@/lib/eingabe";

/** Der eine passende Schritt: entnehmen, übernehmen oder zurückgeben. */
export function Werkzeugknopf({
  werkzeugNr,
  bezeichnung,
  bei,
  ich,
}: {
  werkzeugNr: number;
  bezeichnung: string;
  bei: number | null;
  ich: number;
}) {
  const [{ fehler, meldung }, ausfuehren, laeuft] = useActionState<Formularstand>(
    () => (bei === ich ? gibWerkzeugZurueck(werkzeugNr) : nimmWerkzeug(werkzeugNr, bei)),
    { fehler: {} },
  );
  const text = bei === ich ? "Zurückgeben" : bei === null ? "Entnehmen" : "Übernehmen";
  const problem = meldung ?? fehler.werkzeug;
  return (
    <form action={ausfuehren} className="flex flex-col items-end gap-1.5">
      <button
        type="submit"
        disabled={laeuft}
        aria-label={`${bezeichnung}: ${text}`}
        className="knopf knopf-neben min-w-34"
      >
        {laeuft ? "Moment …" : text}
      </button>
      {problem && (
        <p role="alert" className="max-w-52 text-right text-sm font-medium text-fehler">
          {problem}
        </p>
      )}
    </form>
  );
}
