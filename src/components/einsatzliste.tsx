import Link from "next/link";
import type { nachTeams } from "@/lib/einsaetze";
import { formatUhrzeit } from "@/lib/einsatzregeln";
import { formatTag, formatZahl } from "@/lib/format";
import { notdienstMinuten } from "@/lib/notdienst";
import { formatWochentag } from "@/lib/woche";

type Eintrag = ReturnType<typeof nachTeams>[number];

/** Einsätze untereinander, je Team ein Eintrag. */
export function Einsatzliste({
  einsaetze,
  ziel,
  mitTag = false,
  mitAuftrag = true,
  mitTeam = true,
}: {
  einsaetze: Eintrag[];
  ziel?: (einsatz: Eintrag) => string;
  mitTag?: boolean;
  mitAuftrag?: boolean;
  mitTeam?: boolean;
}) {
  return (
    <ul className="karte divide-y divide-linie">
      {einsaetze.map((einsatz) => {
        const zeit = `${mitTag ? `${formatWochentag(einsatz.datum)}, ${formatTag(einsatz.datum)}, ` : ""}${formatUhrzeit(einsatz)} Uhr`;
        const { auftrag } = einsatz;
        return (
          <li
            key={einsatz.einsatzId}
            className={`relative space-y-1 px-5 py-4 wrap-anywhere ${ziel ? "transition-colors hover:bg-stein/60" : ""}`}
          >
            {ziel ? (
              <Link
                href={ziel(einsatz)}
                className="font-medium tabular-nums after:absolute after:inset-0"
              >
                {zeit}
              </Link>
            ) : (
              <p className="font-medium tabular-nums">{zeit}</p>
            )}
            {notdienstMinuten(einsatz) > 0 && (
              <p className="text-sm font-medium text-kupfer-dunkel">Notdienst</p>
            )}
            {mitTeam && <p>{einsatz.team.join(", ")}</p>}
            {einsatz.erfasstAm && (
              <p className="text-sm font-medium text-gruen tabular-nums">
                {formatZahl(einsatz.stunden)} Stunden erfasst
              </p>
            )}
            {mitAuftrag && (
              <>
                <p>
                  {auftrag.kunde.name}, {auftrag.kunde.adresse}
                </p>
                <p className="whitespace-pre-line text-tinte-leise">
                  {auftrag.auftragsart}: {auftrag.beschreibung}
                </p>
              </>
            )}
          </li>
        );
      })}
    </ul>
  );
}
