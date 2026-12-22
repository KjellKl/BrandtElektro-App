// Beispieldaten zum Ausprobieren. Alle Namen und Adressen sind erfunden.
import { verbinde } from "../src/lib/db";
import { hashePasswort } from "../src/lib/passwort";

const db = verbinde();

// Steht im Repo und ist damit bekannt. Nur zum Ausprobieren auf dem eigenen Rechner.
const BEISPIELPASSWORT = "kabel-dose-lampe";

const tagVor = (tage: number) => {
  const datum = new Date();
  datum.setUTCHours(0, 0, 0, 0);
  datum.setUTCDate(datum.getUTCDate() - tage);
  return datum;
};

async function main() {
  if (process.env.OEFFENTLICH === "1") {
    throw new Error("Beispieldaten gehören nicht auf den Server, ihr Passwort ist öffentlich bekannt.");
  }
  await legeMitarbeiterAn();
  await legeMaterialAn();
  await legeWerkzeugAn();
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
  for (const { mitarbeiterNr } of await db.mitarbeiter.findMany()) {
    await db.zugang.create({
      data: {
        mitarbeiterNr,
        passwortHash: await hashePasswort(BEISPIELPASSWORT),
        startpasswort: false,
      },
    });
  }
  console.log(`Beispiel-Mitarbeiter angelegt. Passwort für alle: ${BEISPIELPASSWORT}`);
}

async function legeMaterialAn() {
  if ((await db.material.count()) > 0) {
    console.log("Es ist schon Material vorhanden, keins angelegt.");
    return;
  }
  // Preise in Cent, frei erfunden.
  await db.material.createMany({
    data: [
      { bezeichnung: "Mantelleitung NYM-J 3x1,5", einheit: "m", einkaufspreis: 95, lagerbestand: 250 },
      { bezeichnung: "Mantelleitung NYM-J 5x2,5", einheit: "m", einkaufspreis: 260, lagerbestand: 80 },
      { bezeichnung: "Schuko-Steckdose, reinweiß", einheit: "Stück", einkaufspreis: 420, lagerbestand: 36 },
      { bezeichnung: "Leitungsschutzschalter B16", einheit: "Stück", einkaufspreis: 380, lagerbestand: 24 },
      { bezeichnung: "Unterputzdose, tief", einheit: "Stück", einkaufspreis: 65, lagerbestand: 120 },
      { bezeichnung: "Verbindungsklemme, 3-fach", einheit: "Stück", einkaufspreis: 28, lagerbestand: 2 },
    ],
  });
  console.log("Beispiel-Material angelegt.");
}

async function legeWerkzeugAn() {
  if ((await db.werkzeug.count()) > 0) {
    console.log("Es ist schon Werkzeug vorhanden, keins angelegt.");
    return;
  }
  const monteur = await db.mitarbeiter.findFirst({ where: { rolle: "Monteur" } });
  await db.werkzeug.createMany({
    data: [
      { bezeichnung: "Bohrhammer 1" },
      { bezeichnung: "Bohrhammer 2" },
      { bezeichnung: "Installationstester" },
      { bezeichnung: "Stehleiter, 8 Stufen" },
      ...(monteur
        ? [
            {
              bezeichnung: "Mauernutfräse",
              standort: "Bus" as const,
              entnommenAm: tagVor(4),
              mitarbeiterNr: monteur.mitarbeiterNr,
            },
          ]
        : []),
    ],
  });
  console.log("Beispiel-Werkzeug angelegt.");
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
            geschaetzteKosten: 18000,
            eingegangenAm: tagVor(9),
            faelligAm: tagVor(2),
          },
          {
            auftragsart: "Installation",
            beschreibung: "Drei neue Steckdosen im Verkaufsraum setzen.",
            geschaetzteKosten: 42000,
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
          geschaetzteKosten: 240000,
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
            geschaetzteKosten: 35000,
            eingegangenAm: tagVor(0),
            faelligAm: tagVor(0),
          },
          {
            auftragsart: "Wartung",
            beschreibung: "Klingelanlage in Haus B durchmessen.",
            geschaetzteKosten: 24000,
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
