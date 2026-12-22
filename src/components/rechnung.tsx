import { ReceiptText, TriangleAlert } from "lucide-react";
import Link from "next/link";
import type { findeAuftrag } from "@/lib/auftraege";
import type { Rolle } from "@/lib/auswahl";
import { formatUhrzeit } from "@/lib/einsatzregeln";
import { formatEuro, formatRechnungsNr, formatTag, formatZahl } from "@/lib/format";
import type { nachAnfahrten } from "@/lib/notdienst";
import type { ladeLeistung } from "@/lib/rechnungen";
import type { Position } from "@/lib/rechnungsregel";
import { darf } from "@/lib/rechte";
import { formatWochentag } from "@/lib/woche";
import { Angabe } from "./anzeige";
import { ErlassKnopf } from "./rechnungsknopf";
import { RechnungsstatusBadge } from "./zahlungsbereich";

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
          <th className="py-2 pr-2 text-right font-medium sm:pr-4">Menge</th>
          <th className="py-2 text-right font-medium">Betrag</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-linie">
        {positionen.map((position, index) => (
          <tr key={index} className="break-inside-avoid align-top">
            <td className="py-3 pr-2 hyphens-auto wrap-anywhere sm:pr-4">
              {position.bezeichnung}
              {position.einzelpreis !== null && (
                <span className="block text-sm text-tinte-leise">
                  {formatEuro(position.einzelpreis)}{" "}
                  {position.art === "Anfahrt" ? "je Anfahrt" : "je Stunde"}
                </span>
              )}
            </td>
            <td className="py-3 pr-2 text-right whitespace-nowrap sm:pr-4">
              {position.art !== "Rabatt" &&
                `${formatZahl(position.menge)} ${position.einheit}`}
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

type Anfahrten = ReturnType<
  typeof nachAnfahrten<Awaited<ReturnType<typeof ladeLeistung>>["einsaetze"][number]>
>;

/** Notdienst-Anfahrten in der Vorschau. Nur der Inhaber kann den Zuschlag erlassen. */
export function Zuschlagsbereich({
  anfahrten,
  stammkunde,
  rolle,
}: {
  anfahrten: Anfahrten;
  stammkunde: boolean;
  rolle: Rolle;
}) {
  const notdienste = anfahrten.filter((anfahrt) => anfahrt.notdienst);
  if (notdienste.length === 0) return null;
  const erlaubt = darf(rolle, "zuschlagErlassen");
  return (
    <section className="karte p-5 sm:p-8">
      <h2 className="text-2xl font-semibold">Notdienstzuschlag</h2>
      <p className="mt-2 max-w-prose text-tinte-leise">
        {erlaubt
          ? `${stammkunde ? "Das ist ein Stammkunde. " : ""}Du kannst den Zuschlag im Einzelfall erlassen.`
          : "Nur der Inhaber kann den Zuschlag erlassen."}
      </p>
      <ul className="mt-5 divide-y divide-linie border-t border-linie">
        {notdienste.map(({ einsaetze, erlassen }) => (
          <li
            key={einsaetze[0].einsatzId}
            className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 pt-4 not-last:pb-4"
          >
            <div className="min-w-0 tabular-nums wrap-anywhere">
              {einsaetze.map((einsatz) => (
                <p key={einsatz.einsatzId}>
                  {formatWochentag(einsatz.datum)}, {formatTag(einsatz.datum)},{" "}
                  {formatUhrzeit(einsatz)} Uhr, {einsatz.mitarbeiter.name}
                </p>
              ))}
              <p
                className={`text-sm font-medium ${erlassen ? "text-gruen" : "text-kupfer-dunkel"}`}
              >
                {erlassen ? "Zuschlag erlassen" : "Zuschlag wird berechnet"}
              </p>
            </div>
            {erlaubt && (
              <ErlassKnopf
                key={String(erlassen)}
                einsatzId={einsaetze[0].einsatzId}
                erlassen={erlassen}
              />
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

type Auftrag = NonNullable<Awaited<ReturnType<typeof findeAuftrag>>>;

/** Rechnung im Auftragsdetail. Erscheint, sobald der Auftrag erledigt ist. */
export function Rechnungsbereich({
  auftrag: { auftragNr, rabattEntscheidung, rechnung, status },
  rabattOffen,
  rolle,
}: {
  auftrag: Auftrag;
  /** Ob der Inhaber noch über den Materialrabatt entscheiden muss (BR2). */
  rabattOffen: boolean;
  rolle: Rolle;
}) {
  if (!rechnung && status !== "erledigt") return null;
  return (
    <section className="mt-10">
      <h2 className="mb-4 text-2xl font-semibold">Rechnung</h2>
      <div className="karte space-y-6 p-5 sm:p-8">
        {rabattOffen && (
          <Pruefhinweise
            texte={["Der Inhaber muss noch über den Materialrabatt entscheiden."]}
          />
        )}
        {rechnung ? (
          <>
            <dl className="grid gap-5 sm:grid-cols-3">
              <Angabe name="Betrag">
                <span className="text-2xl font-semibold">
                  {formatEuro(rechnung.betrag)}
                </span>
              </Angabe>
              <Angabe name="Status">
                <RechnungsstatusBadge status={rechnung.status} />
              </Angabe>
              <Angabe name="Nummer">{formatRechnungsNr(rechnung.rechnungsNr)}</Angabe>
              <Angabe name="Rechnungsdatum">{formatTag(rechnung.rechnungsdatum)}</Angabe>
              <Angabe name="Zahlbar bis">{formatTag(rechnung.faelligAm)}</Angabe>
              {(rechnung.rabattGewaehrt || rabattEntscheidung === false) && (
                <Angabe name="Materialrabatt">
                  {rechnung.rabattGewaehrt ? "gewährt" : "nicht gewährt"}
                </Angabe>
              )}
            </dl>
            <Link
              href={`/rechnungen/${rechnung.rechnungsNr}`}
              className="knopf knopf-neben"
            >
              <ReceiptText aria-hidden className="size-5" />
              Rechnung öffnen
            </Link>
          </>
        ) : darf(rolle, "abrechnen") ? (
          <>
            <p className="max-w-prose text-tinte-leise">
              Die Arbeit ist erledigt. Prüf die Beträge in der Vorschau, bevor
              die Rechnung entsteht.
            </p>
            <Link
              href={`/auftraege/${auftragNr}/rechnung`}
              className="knopf knopf-haupt"
            >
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
