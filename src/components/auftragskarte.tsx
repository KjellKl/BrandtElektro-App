import type { findeAuftrag } from "@/lib/auftraege";
import { formatAuftragNr } from "@/lib/format";
import { Faelligkeit } from "./anzeige";

type Auftrag = Omit<
  NonNullable<Awaited<ReturnType<typeof findeAuftrag>>>,
  "angebot" | "rechnung" | "reparaturen"
>;

/** Kurzfassung des Auftrags beim Planen. */
export function Auftragskarte({ auftrag }: { auftrag: Auftrag }) {
  return (
    <section className="karte space-y-4 p-5 wrap-anywhere sm:p-8">
      <div>
        <h2 className="text-2xl font-semibold">{auftrag.auftragsart}</h2>
        <p className="text-sm text-tinte-leise tabular-nums">
          {formatAuftragNr(auftrag.auftragNr)}
        </p>
      </div>
      <p className="whitespace-pre-line">{auftrag.beschreibung}</p>
      <div>
        <p className="font-medium">{auftrag.kunde.name}</p>
        <p>{auftrag.kunde.adresse}</p>
      </div>
      <div className="tabular-nums">
        <p className="text-sm text-tinte-leise">Fällig am</p>
        <Faelligkeit {...auftrag} />
      </div>
    </section>
  );
}
