// Beispieldaten zum Ausprobieren. Alle Namen und Adressen sind erfunden.
import { verbinde } from "../src/lib/db";

const db = verbinde();

const tagVor = (tage: number) => {
  const datum = new Date();
  datum.setUTCHours(0, 0, 0, 0);
  datum.setUTCDate(datum.getUTCDate() - tage);
  return datum;
};

async function main() {
  await legeMitarbeiterAn();
  await legeKundenAn();
}

async function legeMitarbeiterAn() {
  if ((await db.mitarbeiter.count()) > 0) {
    console.log("Es sind schon Mitarbeiter vorhanden, keine angelegt.");
    return;
  }
  await db.mitarbeiter.createMany({
    data: [
      { name: "Ina Inhaber", rolle: "Inhaber", qualifikation: "Meister" },
      { name: "Paul Planer", rolle: "Planung", qualifikation: "Geselle" },
      { name: "Bea Büro", rolle: "Buero" },
      { name: "Gero Geselle", rolle: "Monteur", qualifikation: "Geselle" },
      { name: "Lara Lehrling", rolle: "Monteur", qualifikation: "Lehrling" },
    ],
  });
  console.log("Beispiel-Mitarbeiter angelegt.");
}

async function legeKundenAn() {
  if ((await db.kunde.count()) > 0) {
    console.log("Es sind schon Kunden vorhanden, keine angelegt.");
    return;
  }

  await db.kunde.create({
    data: {
      name: "Bäckerei Morgenrot GmbH",
      adresse: "Musterstraße 12, 12345 Beispielstadt",
      kundentyp: "Firma",
      stammkunde: true,
      kundeSeit: new Date("2014-03-01"),
      auftraege: {
        create: [
          {
            auftragsart: "Reparatur",
            beschreibung:
              "Sicherung vom großen Backofen fliegt morgens regelmäßig raus.",
            eingegangenAm: tagVor(9),
            faelligAm: tagVor(2),
          },
          {
            auftragsart: "Installation",
            beschreibung: "Drei neue Steckdosen im Verkaufsraum setzen.",
            eingegangenAm: tagVor(3),
            faelligAm: tagVor(-14),
          },
        ],
      },
    },
  });
  await db.kunde.create({
    data: {
      name: "Familie Östermann",
      adresse: "Lindenweg 4, 12345 Beispielstadt",
      kundentyp: "Privat",
      kundeSeit: tagVor(1),
      auftraege: {
        create: {
          auftragsart: "Installation",
          beschreibung: "Wallbox in der Garage anschließen, Zuleitung prüfen.",
          eingegangenAm: tagVor(1),
        },
      },
    },
  });
  await db.kunde.create({
    data: {
      name: "Hausverwaltung Kastanienhof",
      adresse: "Am Markt 1, 12345 Beispielstadt",
      kundentyp: "Firma",
      stammkunde: true,
      kundeSeit: new Date("2009-09-15"),
      auftraege: {
        create: [
          {
            auftragsart: "Notdienst",
            beschreibung: "Treppenhaus ohne Licht, Mieter meldet Brandgeruch.",
            eingegangenAm: tagVor(0),
            faelligAm: tagVor(0),
          },
          {
            auftragsart: "Wartung",
            beschreibung: "Klingelanlage in Haus B durchmessen.",
            eingegangenAm: tagVor(6),
            faelligAm: tagVor(-8),
          },
        ],
      },
    },
  });
  await db.kunde.create({
    data: {
      name: "Jana Beispiel",
      adresse: "Gartenstraße 27, 12345 Beispielstadt",
      kundentyp: "Privat",
      kundeSeit: new Date("2021-06-10"),
    },
  });
  console.log("Beispiel-Kunden und -Aufträge angelegt.");
}

main().finally(() => db.$disconnect());
