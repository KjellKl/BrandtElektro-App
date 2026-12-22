import type { Metadata } from "next";
import { connection } from "next/server";
import { Anmeldeformular, Einrichtung } from "@/components/anmeldeformular";
import { Meldung } from "@/components/felder";
import { istEingerichtet } from "@/lib/anmeldung";
import { db } from "@/lib/db";
import { ladeMitarbeiter } from "@/lib/mitarbeiter";
import { istOeffentlich } from "@/lib/oeffentlich";

export const metadata: Metadata = { title: "Anmelden" };

export default async function AnmeldenSeite() {
  await connection();
  if (await istEingerichtet(db)) {
    return (
      <div className="mx-auto max-w-md">
        <h1 className="titel mb-8">Anmelden</h1>
        <Anmeldeformular />
      </div>
    );
  }
  if (istOeffentlich()) {
    return (
      <div className="mx-auto max-w-2xl">
        <h1 className="titel mb-8">Noch nicht eingerichtet</h1>
        <Meldung text="Den ersten Zugang richtest du direkt auf dem Server ein. Wie das geht, steht in docs/betrieb.md." />
      </div>
    );
  }
  const personen = await ladeMitarbeiter(db);
  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="titel mb-4">Willkommen</h1>
      <p className="mb-8 text-lg">
        {personen.length === 0
          ? "Leg zuerst den Inhaber an. Er trägt danach alle anderen Mitarbeiter ein."
          : "Die App braucht jetzt Passwörter. Zuerst wählt der Inhaber seins, danach gibt er allen anderen ein Startpasswort."}
      </p>
      <Einrichtung
        inhaber={personen
          .filter(({ rolle }) => rolle === "Inhaber")
          .map(({ mitarbeiterNr, name }) => ({ wert: String(mitarbeiterNr), name }))}
      />
    </div>
  );
}
