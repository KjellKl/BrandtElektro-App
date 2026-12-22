import { Plus } from "lucide-react";
import Link from "next/link";
import type { Rolle } from "@/lib/auswahl";
import { formatEuro, formatTag, formatVertragNr } from "@/lib/format";
import type { findeKunde } from "@/lib/kunden";
import { darf } from "@/lib/rechte";
import { heutigerTag } from "@/lib/rechnungstage";
import { type Vertragszeit, vertragsstand } from "@/lib/vertragsregel";

const FARBEN = {
  läuft: "bg-gruen-hell text-gruen",
  "beginnt noch": "bg-blau-hell text-blau",
  beendet: "bg-stein-dunkel text-tinte-leise",
};

export function VertragsstandBadge({ vertrag }: { vertrag: Vertragszeit }) {
  const stand = vertragsstand(vertrag, heutigerTag());
  return (
    <span
      className={`inline-block rounded-feld px-2 py-0.5 text-sm font-medium whitespace-nowrap ${FARBEN[stand]}`}
    >
      {stand}
    </span>
  );
}

type Kunde = NonNullable<Awaited<ReturnType<typeof findeKunde>>>;

/** Wartungsverträge beim Kunden (R7). Privatkunden haben keine. */
export function Vertragsbereich({
  kunde: { kundenNr, kundentyp, vertraege },
  rolle,
}: {
  kunde: Kunde;
  rolle: Rolle;
}) {
  if (kundentyp !== "Firma") return null;
  return (
    <section className="mb-10">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-2xl font-semibold">Wartungsverträge</h2>
        {darf(rolle, "abrechnen") && (
          <Link href={`/kunden/${kundenNr}/wartungsvertrag`} className="knopf knopf-neben">
            <Plus aria-hidden className="size-5" />
            Wartungsvertrag anlegen
          </Link>
        )}
      </div>
      {vertraege.length > 0 ? (
        <ul className="karte divide-y divide-linie">
          {vertraege.map((vertrag) => (
            <li
              key={vertrag.vertragNr}
              className="relative flex flex-wrap items-center justify-between gap-x-6 gap-y-1 px-5 py-4 tabular-nums transition-colors hover:bg-stein/60"
            >
              <div>
                <p className="flex flex-wrap items-center gap-3">
                  <Link
                    href={`/vertraege/${vertrag.vertragNr}`}
                    className="font-medium after:absolute after:inset-0"
                  >
                    {formatVertragNr(vertrag.vertragNr)}
                  </Link>
                  <VertragsstandBadge vertrag={vertrag} />
                </p>
                <p className="mt-1 text-sm text-tinte-leise">
                  ab {formatTag(vertrag.beginn)}
                  {vertrag.ende && `, endet am ${formatTag(vertrag.ende)}`}
                </p>
              </div>
              <p>{formatEuro(vertrag.jahrespauschale)} im Jahr</p>
            </li>
          ))}
        </ul>
      ) : (
        <p className="karte px-5 py-4 text-tinte-leise">Noch kein Wartungsvertrag.</p>
      )}
    </section>
  );
}
