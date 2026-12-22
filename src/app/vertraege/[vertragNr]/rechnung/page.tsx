import { CircleAlert } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Hinweis } from "@/components/anzeige";
import { PauschalKnopf } from "@/components/pauschalknopf";
import { Positionstabelle } from "@/components/rechnung";
import { Zurueck } from "@/components/zurueck";
import { db } from "@/lib/db";
import { formatVertragNr, leseNummer } from "@/lib/format";
import { heutigerTag } from "@/lib/rechnungstage";
import { verlangeAnmeldung } from "@/lib/sitzung";
import { abgerechneteJahre, findeVertrag, pauschalposition } from "@/lib/vertraege";
import { offeneJahre } from "@/lib/vertragsregel";

export const metadata: Metadata = { title: "Rechnung prüfen" };

/** Vorschau für das älteste offene Vertragsjahr (R9). */
export default async function VertragsrechnungSeite({
  params,
}: PageProps<"/vertraege/[vertragNr]/rechnung">) {
  await verlangeAnmeldung("abrechnen");
  const nummer = leseNummer((await params).vertragNr);
  const vertrag = nummer && (await findeVertrag(db, nummer));
  if (!vertrag) notFound();
  const { jahrespauschale, kunde, vertragNr } = vertrag;
  const [jahr, ...weitere] = offeneJahre(vertrag, abgerechneteJahre(vertrag), heutigerTag());
  const zurueck = <Zurueck href={`/vertraege/${vertragNr}`} text="Zum Vertrag" />;

  if (!jahr) {
    return (
      <Hinweis Icon={CircleAlert} titel="Keine Rechnung fällig">
        <p>Alle begonnenen Vertragsjahre sind abgerechnet.</p>
        {zurueck}
      </Hinweis>
    );
  }
  return (
    <>
      <div className="mb-4">{zurueck}</div>
      <h1 className="titel mb-2">Rechnung prüfen</h1>
      <p className="mb-8 text-tinte-leise tabular-nums wrap-anywhere">
        {formatVertragNr(vertragNr)}, {kunde.name}
      </p>
      <div className="max-w-3xl space-y-6">
        <section className="karte p-5 sm:p-8">
          <Positionstabelle
            positionen={[pauschalposition(vertrag, jahr)]}
            betrag={jahrespauschale}
          />
        </section>
        <p className="max-w-prose text-tinte-leise">
          {weitere.length > 0 &&
            `Danach ${weitere.length === 1 ? "ist noch ein weiteres Vertragsjahr" : `sind noch ${weitere.length} weitere Vertragsjahre`} offen. `}
          Eine erstellte Rechnung lässt sich nicht mehr ändern. Stimmt die
          Pauschale nicht, ändere sie vorher im Vertrag.
        </p>
        <PauschalKnopf vertragNr={vertragNr} gesehen={{ jahr, betrag: jahrespauschale }} />
      </div>
    </>
  );
}
