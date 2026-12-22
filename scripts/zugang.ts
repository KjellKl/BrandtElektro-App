// Gibt jemandem direkt am Server ein Startpasswort: für den ersten Inhaber
// oder wenn der einzige Inhaber sein Passwort vergessen hat.
// Aufruf: npm run zugang -- "Vorname Nachname"
import { setzeStartpasswort } from "../src/lib/anmeldung";
import { verbinde } from "../src/lib/db";
import { normalerName } from "../src/lib/name";
import { zufallspasswort } from "../src/lib/passwort";

const db = verbinde();

async function main() {
  const name = process.argv.slice(2).join(" ").trim();
  if (!name) throw new Error('Bitte den Namen angeben: npm run zugang -- "Vorname Nachname"');
  const personen = await db.mitarbeiter.findMany();
  const person =
    personen.length === 0
      ? await db.mitarbeiter.create({ data: { name, rolle: "Inhaber" } })
      : personen.find((p) => normalerName(p.name) === normalerName(name));
  if (!person) throw new Error(`„${name}“ steht nicht in der Mitarbeiterliste.`);
  const passwort = zufallspasswort();
  await setzeStartpasswort(db, person.mitarbeiterNr, passwort);
  console.log(`Startpasswort für ${person.name} (${person.rolle}): ${passwort}`);
  console.log("Es gilt nur für die erste Anmeldung.");
}

main()
  .catch((fehler: Error) => {
    console.error(fehler.message);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
