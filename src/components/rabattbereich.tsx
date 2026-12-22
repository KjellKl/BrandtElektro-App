import type { Rolle } from "@/lib/auswahl";
import { formatEuro } from "@/lib/format";
import type { Rabatt } from "@/lib/rechnungsregel";
import { darf } from "@/lib/rechte";
import { Angabe } from "./anzeige";
import { RabattKnopf } from "./rechnungsknopf";

/** Rabattvorschlag in der Vorschau (BR2). Entscheiden kann nur der Inhaber. */
export function Rabattbereich({
  auftragNr,
  rabatt: { einkauf, betrag, entscheidung },
  rolle,
}: {
  auftragNr: number;
  rabatt: Rabatt;
  rolle: Rolle;
}) {
  const erlaubt = darf(rolle, "rabatt");
  return (
    <section className="karte p-5 sm:p-8">
      <h2 className="text-2xl font-semibold">Materialrabatt</h2>
      <p className="mt-2 max-w-prose text-tinte-leise">
        Firmenkunde mit Material über 5.000 €: Die App schlägt 20 % Rabatt auf
        das Material vor.{" "}
        {erlaubt ? "Du entscheidest, ob es ihn gibt." : "Darüber entscheidet der Inhaber."}
      </p>
      <dl className="mt-5 grid gap-5 border-t border-linie pt-5 sm:grid-cols-3">
        <Angabe name="Material im Einkauf">{formatEuro(einkauf)}</Angabe>
        <Angabe name="Rabatt">{formatEuro(betrag)}</Angabe>
        <Angabe name="Entscheidung">
          <span
            className={`font-medium ${entscheidung === null ? "text-kupfer-dunkel" : entscheidung ? "text-gruen" : ""}`}
          >
            {entscheidung === null
              ? "fehlt noch"
              : entscheidung
                ? "gewährt"
                : "kein Rabatt"}
          </span>
        </Angabe>
      </dl>
      {erlaubt && (
        <div className="mt-6 flex flex-wrap gap-3">
          {entscheidung !== true && <RabattKnopf auftragNr={auftragNr} gewaehren />}
          {entscheidung !== false && (
            <RabattKnopf auftragNr={auftragNr} gewaehren={false} />
          )}
        </div>
      )}
    </section>
  );
}
