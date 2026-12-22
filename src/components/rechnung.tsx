import { ReceiptText, TriangleAlert } from "lucide-react";
import Link from "next/link";
import type { findeAuftrag } from "@/lib/auftraege";
import type { Rolle } from "@/lib/auswahl";
import { formatEuro, formatRechnungsNr, formatTag, formatZahl } from "@/lib/format";
import type { Position } from "@/lib/rechnungsregel";
import { darf } from "@/lib/rechte";
import { Angabe } from "./anzeige";

/** Positionen mit Summe, gleich in Vorschau und fertiger Rechnung. */
export function Positionstabelle({
  positionen,
  betrag,
}: {
  positionen: Position[];
  betrag: number;
}) {
  return (
    <table className="w-full tabular-nums">
      <thead className="border-b border-tinte text-left text-sm text-tinte-leise">
        <tr>
          <th className="py-2 pr-4 font-medium">Leistung</th>
          <th className="py-2 pr-4 text-right font-medium">Menge</th>
          <th className="py-2 text-right font-medium">Betrag</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-linie">
        {positionen.map((position, index) => (
          <tr key={index} className="break-inside-avoid align-top">
            <td className="py-3 pr-4 wrap-anywhere">
              {position.bezeichnung}
              {position.einzelpreis !== null && (
                <span className="block text-sm text-tinte-leise">
                  {formatEuro(position.einzelpreis)} je Stunde
                </span>
              )}
            </td>
            <td className="py-3 pr-4 text-right whitespace-nowrap">
              {formatZahl(position.menge)} {position.einheit}
            </td>
            <td className="py-3 text-right whitespace-nowrap">
              {formatEuro(position.betrag)}
            </td>
          </tr>
        ))}
        <tr className="break-inside-avoid border-y border-tinte text-xl font-semibold">
          <th scope="row" colSpan={2} className="py-4 pr-4 text-left">
            Rechnungsbetrag
          </th>
          <td className="py-4 text-right whitespace-nowrap">{formatEuro(betrag)}</td>
        </tr>
      </tbody>
    </table>
  );
}

/** Was die Vorschau beim Prüfen anmerkt. Sperrt nicht. */
export function Pruefhinweise({ texte }: { texte: string[] }) {
  if (texte.length === 0) return null;
  return (
    <ul className="space-y-3 rounded-karte bg-kupfer-hell px-5 py-4 text-kupfer-dunkel">
      {texte.map((text) => (
        <li key={text} className="flex gap-3">
          <TriangleAlert aria-hidden className="mt-0.5 size-5 shrink-0" />
          {text}
        </li>
      ))}
    </ul>
  );
}

type Auftrag = NonNullable<Awaited<ReturnType<typeof findeAuftrag>>>;

/** Rechnung im Auftragsdetail. Erscheint, sobald der Auftrag erledigt ist. */
export function Rechnungsbereich({
  auftrag: { auftragNr, rechnung, status },
  rolle,
}: {
  auftrag: Auftrag;
  rolle: Rolle;
}) {
  if (!rechnung && status !== "erledigt") return null;
  const ziel = `/auftraege/${auftragNr}/rechnung`;
  return (
    <section className="mt-10">
      <h2 className="mb-4 text-2xl font-semibold">Rechnung</h2>
      <div className="karte space-y-6 p-5 sm:p-8">
        {rechnung ? (
          <>
            <dl className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
              <Angabe name="Betrag">
                <span className="text-2xl font-semibold">
                  {formatEuro(rechnung.betrag)}
                </span>
              </Angabe>
              <Angabe name="Nummer">{formatRechnungsNr(rechnung.rechnungsNr)}</Angabe>
              <Angabe name="Rechnungsdatum">{formatTag(rechnung.rechnungsdatum)}</Angabe>
              <Angabe name="Zahlbar bis">{formatTag(rechnung.faelligAm)}</Angabe>
            </dl>
            <Link href={ziel} className="knopf knopf-neben">
              <ReceiptText aria-hidden className="size-5" />
              Ansehen und drucken
            </Link>
          </>
        ) : darf(rolle, "abrechnen") ? (
          <>
            <p className="max-w-prose text-tinte-leise">
              Die Arbeit ist erledigt. Prüf die Beträge in der Vorschau, bevor
              die Rechnung entsteht.
            </p>
            <Link href={ziel} className="knopf knopf-haupt">
              <ReceiptText aria-hidden className="size-5" />
              Rechnung vorbereiten
            </Link>
          </>
        ) : (
          <p className="text-tinte-leise">
            Noch nicht abgerechnet. Das übernehmen Büro oder Inhaber.
          </p>
        )}
      </div>
    </section>
  );
}
