import type { ReactNode } from "react";
import type { Auftragsart } from "@/lib/auswahl";

/** Das gemeinsame Blatt für Angebot, Rechnung und Mahnung. */
export function Druckblatt({
  empfaenger,
  angaben,
  titel,
  auftrag,
  children,
}: {
  empfaenger: { name: string; adresse: string };
  angaben: [name: string, wert: string][];
  titel: string;
  auftrag?: { auftragsart: Auftragsart; beschreibung: string };
  children: ReactNode;
}) {
  return (
    <article className="max-w-3xl rounded-karte bg-white p-6 wrap-anywhere shadow-karte sm:p-14 print:max-w-none print:p-0 print:shadow-none">
      <p className="font-titel text-lg font-semibold">Elektro Brandt & Söhne</p>
      <div className="mt-12 flex flex-wrap justify-between gap-8">
        <address className="max-w-xs not-italic">
          {empfaenger.name}
          <br />
          {empfaenger.adresse}
        </address>
        <dl className="grid grid-cols-[auto_auto] content-start gap-x-6 gap-y-1 tabular-nums">
          {angaben.map(([name, wert]) => (
            <div key={name} className="col-span-2 grid grid-cols-subgrid">
              <dt className="text-tinte-leise">{name}</dt>
              <dd>{wert}</dd>
            </div>
          ))}
        </dl>
      </div>
      <h1 className="mt-14 text-3xl font-semibold tabular-nums">{titel}</h1>
      {auftrag && (
        <>
          <h2 className="mt-8 text-lg font-semibold">{auftrag.auftragsart}</h2>
          <p className="mt-1 whitespace-pre-line">{auftrag.beschreibung}</p>
        </>
      )}
      {children}
    </article>
  );
}
