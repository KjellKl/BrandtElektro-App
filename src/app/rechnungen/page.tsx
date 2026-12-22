import { ReceiptText, SearchX } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Hinweis } from "@/components/anzeige";
import { Filterleiste } from "@/components/filterleiste";
import { RechnungsstatusBadge } from "@/components/zahlungsbereich";
import { db } from "@/lib/db";
import { formatEuro, formatRechnungsNr, formatTag } from "@/lib/format";
import {
  naechsterSchritt,
  RECHNUNGSSTATUS,
  rechnungsstatusname,
} from "@/lib/mahnregel";
import { darf } from "@/lib/rechte";
import { heutigerTag } from "@/lib/rechnungstage";
import { verlangeAnmeldung } from "@/lib/sitzung";
import { faelligeVertraege } from "@/lib/vertraege";
import { type Rechnungszeile, sucheRechnungen } from "@/lib/zahlungen";

export const metadata: Metadata = { title: "Rechnungen" };

const FILTER = ["unbezahlt", ...RECHNUNGSSTATUS] as const;
const filtername = (filter: (typeof FILTER)[number]) =>
  filter === "unbezahlt" ? filter : rechnungsstatusname(filter);
const ziel = (rechnung: Rechnungszeile) => `/rechnungen/${rechnung.rechnungsNr}`;

export default async function RechnungenSeite({
  searchParams,
}: PageProps<"/rechnungen">) {
  const person = await verlangeAnmeldung("auftraege");
  const parameter = await searchParams;
  const suche = typeof parameter.suche === "string" ? parameter.suche : "";
  const status = FILTER.find((filter) => filtername(filter) === parameter.status);
  const heute = heutigerTag();
  const [unbezahlt, rechnungen, vertraege] = await Promise.all([
    sucheRechnungen(db, { status: "unbezahlt" }),
    sucheRechnungen(db, { suche, status }),
    faelligeVertraege(db),
  ]);
  const zuTun = [
    ...vertraege.map((vertrag) => ({
      key: `V${vertrag.vertragNr}`,
      // Die Vorschau sehen nur Büro und Inhaber, die Planung landet beim Vertrag.
      ziel: `/vertraege/${vertrag.vertragNr}${darf(person.rolle, "abrechnen") ? "/rechnung" : ""}`,
      kunde: vertrag.kunde.name,
      schritt: "Wartungspauschale abrechnen, fällig",
      seit: vertrag.seit,
      betrag: vertrag.jahrespauschale,
    })),
    ...unbezahlt.flatMap((rechnung) => {
      const naechster = naechsterSchritt(rechnung);
      if (!naechster || naechster.faelligAb > heute) return [];
      return {
        key: `R${rechnung.rechnungsNr}`,
        ziel: ziel(rechnung),
        kunde: rechnung.kundenname,
        schritt: `${rechnungsstatusname(naechster.schritt)} fällig`,
        seit: naechster.faelligAb,
        betrag: rechnung.betrag,
      };
    }),
  ].sort((a, b) => a.seit.getTime() - b.seit.getTime());
  const gefiltert = Boolean(suche.trim() || status);

  if (rechnungen.length === 0 && zuTun.length === 0 && !gefiltert) {
    return (
      <>
        <h1 className="titel mb-8">Rechnungen</h1>
        <Hinweis Icon={ReceiptText} titel="Noch keine Rechnungen">
          <p>Rechnungen entstehen aus erledigten Aufträgen und Wartungsverträgen.</p>
          <Link href="/auftraege?status=erledigt" className="textlink">
            Erledigte Aufträge anzeigen
          </Link>
        </Hinweis>
      </>
    );
  }

  return (
    <>
      <div className="mb-8 flex flex-wrap items-end justify-between gap-x-10 gap-y-4">
        <h1 className="titel">Rechnungen</h1>
        <p className="tabular-nums">
          <span className="block text-sm text-tinte-leise">Noch nicht bezahlt</span>
          <span className="text-2xl font-semibold">
            {formatEuro(unbezahlt.reduce((summe, { betrag }) => summe + betrag, 0))}
          </span>
        </p>
      </div>

      {zuTun.length > 0 && (
        <section className="mb-10">
          <h2 className="mb-4 text-2xl font-semibold">Zu tun</h2>
          <ul className="karte divide-y divide-linie">
            {zuTun.map((punkt) => (
              <li
                key={punkt.key}
                className="relative flex flex-wrap items-center justify-between gap-x-6 gap-y-1 px-5 py-4 transition-colors hover:bg-stein/60"
              >
                <div className="min-w-0 wrap-anywhere">
                  <Link
                    href={punkt.ziel}
                    className="font-medium after:absolute after:inset-0"
                  >
                    {punkt.kunde}
                  </Link>
                  <p className="text-sm font-medium text-fehler tabular-nums">
                    {punkt.schritt} seit {formatTag(punkt.seit)}
                  </p>
                </div>
                <p className="tabular-nums">{formatEuro(punkt.betrag)}</p>
              </li>
            ))}
          </ul>
        </section>
      )}

      {(gefiltert || rechnungen.length > 0) && (
        <Filterleiste
          suchlabel="Rechnungen durchsuchen"
          platzhalter="Kunde oder Nummer"
          werte={{ suche, status: status ? filtername(status) : "" }}
          auswahlen={[
            { name: "status", label: "Status", alle: "Jeder Status", werte: FILTER.map(filtername) },
          ]}
        />
      )}
      {rechnungen.length > 0 ? (
        <div className="karte overflow-hidden">
          <table className="w-full tabular-nums">
            <thead className="border-b border-linie">
              <tr>
                <th className="kopfzelle hidden sm:table-cell">Nummer</th>
                <th className="kopfzelle">Kunde</th>
                <th className="kopfzelle hidden sm:table-cell">Status</th>
                <th className="kopfzelle hidden text-right sm:table-cell">Zahlbar bis</th>
                <th className="kopfzelle text-right">Betrag</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-linie">
              {rechnungen.map((rechnung) => (
                <tr
                  key={rechnung.rechnungsNr}
                  className="relative align-top transition-colors hover:bg-stein/60"
                >
                  <td className="hidden px-5 py-4 text-tinte-leise sm:table-cell">
                    {formatRechnungsNr(rechnung.rechnungsNr)}
                  </td>
                  <td className="px-5 py-4 wrap-anywhere">
                    <Link
                      href={ziel(rechnung)}
                      className="font-medium after:absolute after:inset-0"
                    >
                      {rechnung.kundenname}
                    </Link>
                    <span className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-tinte-leise sm:hidden">
                      {formatRechnungsNr(rechnung.rechnungsNr)}
                      <RechnungsstatusBadge status={rechnung.status} />
                      <span>bis {formatTag(rechnung.faelligAm)}</span>
                    </span>
                  </td>
                  <td className="hidden px-5 py-4 sm:table-cell">
                    <RechnungsstatusBadge status={rechnung.status} />
                  </td>
                  <td className="hidden px-5 py-4 text-right sm:table-cell">
                    {formatTag(rechnung.faelligAm)}
                    {!rechnung.bezahltAm && rechnung.faelligAm < heute && (
                      <span className="block text-sm font-medium text-fehler">überfällig</span>
                    )}
                  </td>
                  <td className="px-5 py-4 text-right whitespace-nowrap">
                    {formatEuro(rechnung.betrag)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : gefiltert ? (
        <Hinweis Icon={SearchX} titel="Keine Rechnung passt dazu">
          <p>Probier ein anderes Wort oder nimm den Filter heraus.</p>
          <Link href="/rechnungen" className="textlink">
            Alle Rechnungen anzeigen
          </Link>
        </Hinweis>
      ) : null}
    </>
  );
}
