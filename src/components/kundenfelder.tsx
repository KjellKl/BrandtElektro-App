import { KUNDENTYPEN } from "@/lib/auswahl";
import type { Feldfehler } from "@/lib/eingabe";
import { Auswahlknoepfe, Textfeld } from "./felder";

/** Felder eines Kunden, beim neuen Auftrag und beim Bearbeiten gleich. */
export function Kundenfelder({
  vorgaben,
  fehler,
  autoFocus,
}: {
  vorgaben: {
    name?: string;
    adresse?: string;
    kundentyp?: string;
    stammkunde?: boolean;
    kundeSeit: string;
  };
  fehler: Feldfehler;
  autoFocus?: boolean;
}) {
  return (
    <>
      <Textfeld feld="name" label="Name" defaultValue={vorgaben.name} autoFocus={autoFocus} pflicht fehler={fehler} />
      <Textfeld
        feld="adresse"
        label="Adresse"
        placeholder="Straße, Hausnummer, PLZ, Ort"
        defaultValue={vorgaben.adresse}
        pflicht
        fehler={fehler}
      />
      <div className="grid gap-5 sm:grid-cols-2">
        <Auswahlknoepfe feld="kundentyp" label="Kundentyp" werte={KUNDENTYPEN} gewaehlt={vorgaben.kundentyp} fehler={fehler} />
        <Textfeld feld="kundeSeit" label="Kunde seit" type="date" defaultValue={vorgaben.kundeSeit} pflicht fehler={fehler} />
      </div>
      <label className="flex min-h-11 w-fit items-center gap-3">
        <input
          type="checkbox"
          name="stammkunde"
          defaultChecked={vorgaben.stammkunde}
          className="size-5 accent-kupfer"
        />
        Stammkunde
      </label>
    </>
  );
}
