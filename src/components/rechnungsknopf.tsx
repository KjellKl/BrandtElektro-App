"use client";

import { rechneAb } from "@/app/auftraege/rechnung-aktionen";
import { Aktionsknopf } from "./aktionsknopf";

export function RechnungErstellenKnopf({
  auftragNr,
  betrag,
}: {
  auftragNr: number;
  betrag: number;
}) {
  return (
    <Aktionsknopf
      aktion={() => rechneAb(auftragNr, betrag)}
      text="Rechnung erstellen"
      stil="knopf knopf-haupt"
    />
  );
}
