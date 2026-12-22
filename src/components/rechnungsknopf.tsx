"use client";

import {
  erlasseZuschlag,
  rechneAb,
  speichereRabatt,
} from "@/app/auftraege/rechnung-aktionen";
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

export function RabattKnopf({
  auftragNr,
  gewaehren,
}: {
  auftragNr: number;
  gewaehren: boolean;
}) {
  return (
    <Aktionsknopf
      aktion={() => speichereRabatt(auftragNr, gewaehren)}
      text={gewaehren ? "Rabatt gewähren" : "Keinen Rabatt geben"}
    />
  );
}
