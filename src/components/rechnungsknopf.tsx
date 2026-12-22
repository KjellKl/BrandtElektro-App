"use client";

import { erlasseZuschlag, rechneAb } from "@/app/auftraege/rechnung-aktionen";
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

export function ErlassKnopf({
  einsatzId,
  erlassen,
}: {
  einsatzId: number;
  erlassen: boolean;
}) {
  return (
    <Aktionsknopf
      aktion={() => erlasseZuschlag(einsatzId, !erlassen)}
      text={erlassen ? "Doch berechnen" : "Zuschlag erlassen"}
    />
  );
}
