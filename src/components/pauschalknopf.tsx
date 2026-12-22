"use client";

import { berechnePauschale } from "@/app/vertraege/aktionen";
import { Aktionsknopf } from "./aktionsknopf";

export function PauschalKnopf({
  vertragNr,
  gesehen,
}: {
  vertragNr: number;
  gesehen: { jahr: Date; betrag: number };
}) {
  return (
    <Aktionsknopf
      aktion={() => berechnePauschale(vertragNr, gesehen)}
      text="Rechnung erstellen"
      stil="knopf knopf-haupt"
    />
  );
}
