import { Printer } from "lucide-react";
import Link from "next/link";
import type { Rolle } from "@/lib/auswahl";
import { formatTag, tagAlsText } from "@/lib/format";
import {
  bisherigeSchritte,
  naechsterSchritt,
  type Rechnungsstatus,
  rechnungsstatusname,
} from "@/lib/mahnregel";
import { darf } from "@/lib/rechte";
import { heutigerTag } from "@/lib/rechnungstage";
import type { Rechnungszeile } from "@/lib/zahlungen";
import { SchrittKnopf, Zahlungsformular, ZuruecknehmenKnopf } from "./zahlung";

const FARBEN: Record<Rechnungsstatus, string> = {
  offen: "bg-blau-hell text-blau",
  Mahnung1: "bg-kupfer-hell text-kupfer-dunkel",
  Mahnung2: "bg-kupfer-hell text-kupfer-dunkel",
  Anwalt: "bg-fehler-hell text-fehler",
  bezahlt: "bg-gruen-hell text-gruen",
};

export function RechnungsstatusBadge({ status }: { status: Rechnungsstatus }) {
  return (
    <span
      className={`inline-block rounded-feld px-2 py-0.5 text-sm font-medium whitespace-nowrap ${FARBEN[status]}`}
    >
      {rechnungsstatusname(status)}
    </span>
  );
}

/** Zahlungsstand über der Rechnung: was war, was als Nächstes kommt und die Knöpfe dazu. */
export function Zahlungsbereich({
  rechnung,
  rolle,
}: {
  rechnung: Rechnungszeile;
  rolle: Rolle;
}) {
  const { bezahltAm, rechnungsNr, status } = rechnung;
  const heute = heutigerTag();
  const erlaubt = darf(rolle, "abrechnen");
  const naechster = naechsterSchritt(rechnung);
  const faellig = naechster !== null && naechster.faelligAb <= heute;
  const verlauf = [
    { name: "Rechnung erstellt", am: rechnung.rechnungsdatum },
    ...bisherigeSchritte(rechnung).map((schritt) => ({
      name:
        schritt.status === "Anwalt"
          ? "An Anwalt übergeben"
          : `${rechnungsstatusname(schritt.status)} verschickt`,
      am: schritt.am,
    })),
    ...(bezahltAm ? [{ name: "Bezahlt", am: bezahltAm }] : []),
  ];

  return (
    <section className="karte mb-6 max-w-3xl p-5 sm:p-8 print:hidden">
      <div className="mb-5 flex flex-wrap items-center gap-4">
        <h2 className="text-2xl font-semibold">Zahlung</h2>
        <RechnungsstatusBadge status={status} />
      </div>
      <dl className="max-w-md space-y-1.5 tabular-nums">
        {verlauf.map(({ name, am }) => (
          <div key={name} className="flex justify-between gap-6">
            <dt>{name}</dt>
            <dd>{formatTag(am)}</dd>
          </div>
        ))}
        {naechster && (
          <div
            className={`flex justify-between gap-6 ${faellig ? "font-medium text-fehler" : "text-tinte-leise"}`}
          >
            <dt>
              {rechnungsstatusname(naechster.schritt)} {faellig ? "fällig seit" : "möglich ab"}
            </dt>
            <dd>{formatTag(naechster.faelligAb)}</dd>
          </div>
        )}
      </dl>
      {erlaubt && (
        <div className="mt-6 space-y-6 border-t border-linie pt-6">
          {faellig &&
            (naechster.schritt === "Anwalt" ? (
              <SchrittKnopf rechnungsNr={rechnungsNr} schritt="Anwalt" />
            ) : (
              <Link
                href={`/rechnungen/${rechnungsNr}/mahnung?stufe=${naechster.schritt === "Mahnung1" ? 1 : 2}`}
                className="knopf knopf-haupt"
              >
                <Printer aria-hidden className="size-5" />
                {rechnungsstatusname(naechster.schritt)} vorbereiten
              </Link>
            ))}
          {!bezahltAm && (
            <Zahlungsformular rechnungsNr={rechnungsNr} heute={tagAlsText(heute)} />
          )}
          {status !== "offen" && (
            <ZuruecknehmenKnopf rechnungsNr={rechnungsNr} status={status} />
          )}
        </div>
      )}
    </section>
  );
}
