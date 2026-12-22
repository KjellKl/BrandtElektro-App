"use client";

import { useActionState } from "react";
import type { Formularstand } from "@/lib/eingabe";
import { Meldung } from "./felder";

/** Ein einzelner Knopf mit Fehlermeldung, z. B. „Auftrag erledigt“. */
export function Aktionsknopf({
  aktion,
  text,
  stil = "knopf knopf-neben",
}: {
  aktion: () => Promise<Formularstand>;
  text: string;
  stil?: string;
}) {
  const [{ fehler, meldung }, ausfuehren, laeuft] =
    useActionState<Formularstand>(aktion, { fehler: {} });
  return (
    <form action={ausfuehren} className="space-y-4">
      <Meldung text={meldung ?? Object.values(fehler)[0]} />
      <button type="submit" disabled={laeuft} className={stil}>
        {laeuft ? "Einen Moment …" : text}
      </button>
    </form>
  );
}
