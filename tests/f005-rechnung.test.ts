import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { aendereAuftrag } from "@/lib/auftraege";
import type { Qualifikation } from "@/lib/auswahl";
import {
  aendereVerbrauch,
  erfasseMaterial,
  erledigeAuftrag,
  ladeErfassung,
  oeffneAuftragWieder,
  type Person,
} from "@/lib/erfassung";
import { aendereKunde } from "@/lib/kunden";
import {
  erstelleRechnung,
  findeRechnung,
  ladeLeistung,
  ladeStundensaetze,
  speichereStundensaetze,
  stundensatzdaten,
} from "@/lib/rechnungen";
import {
  berechneRechnung,
  istNotdienstzeit,
  istRabattfall,
} from "@/lib/rechnungsregel";
import { neueTestdatenbank } from "./testdatenbank";

const { db, aufraeumen } = neueTestdatenbank();
afterAll(aufraeumen);

const DATUM = new Date("2026-03-02"); // Montag
const SAETZE = { Lehrling: 3000, Geselle: 5850, Meister: 7500 };

const arbeit = (qualifikation: Qualifikation, stunden: number) => ({
  datum: DATUM,
  beginn: "08:00",
  stunden,
  mitarbeiter: { qualifikation },
});
const posten = (materialNr: number, menge: number, einkaufspreis: number) => ({
  materialNr,
  menge,
  einkaufspreis,
  material: { bezeichnung: `Material ${materialNr}`, einheit: "m" },
});

describe("Rechengrundlage", () => {
  it("rechnet Stunden × Stundensatz plus Material mit 30 % Aufschlag", () => {
    const { betrag, positionen } = berechneRechnung(
      { einsaetze: [arbeit("Geselle", 2)], materialverbrauch: [posten(1, 10, 100)] },
      SAETZE,
    );
    expect(positionen.map((p) => p.betrag)).toEqual([11_700, 1_300]);
    expect(betrag).toBe(13_000);
  });

  it("nimmt je Qualifikation den eigenen Satz und fasst Stunden zusammen", () => {
    const { positionen, betrag } = berechneRechnung(
      {
        einsaetze: [
          arbeit("Lehrling", 3.25),
          arbeit("Geselle", 3.25),
          arbeit("Geselle", 1.5),
          arbeit("Meister", 1),
        ],
        materialverbrauch: [],
      },
      SAETZE,
    );
    expect(positionen.map((p) => [p.bezeichnung, p.menge, p.betrag])).toEqual([
      ["Arbeitszeit Lehrling", 3.25, 9_750],
      ["Arbeitszeit Geselle", 4.75, 27_788], // 27787,5 wird aufgerundet
      ["Arbeitszeit Meister", 1, 7_500],
    ]);
    expect(betrag).toBe(45_038);
  });

  it("fasst gleiches Material auch bei verschiedenen Preisen zusammen", () => {
    const { positionen } = berechneRechnung(
      { einsaetze: [], materialverbrauch: [posten(1, 1, 100), posten(1, 2, 200)] },
      SAETZE,
    );
    expect(positionen).toHaveLength(1);
    expect(positionen[0]).toMatchObject({ menge: 3, betrag: 650, einzelpreis: null });
  });

  it.each([
    [10, 95, 1_235],
    [0.1, 95, 12], // 12,35
    [0.07, 5, 0], // 0,455
    [1.15, 100, 150], // 149,5
    [2.5, 1, 3], // 3,25
  ])("rundet Material auf ganze Cent: %s × %s", (menge, preis, erwartet) => {
    const { betrag } = berechneRechnung(
      { einsaetze: [], materialverbrauch: [posten(1, menge, preis)] },
      SAETZE,
    );
    expect(betrag).toBe(erwartet);
  });

  it("nennt nur Stundensätze, die gebraucht werden und fehlen", () => {
    const einsaetze = [arbeit("Lehrling", 1), arbeit("Geselle", 1)];
    expect(
      berechneRechnung({ einsaetze, materialverbrauch: [] }, { Geselle: 1 })
        .fehlendeSaetze,
    ).toEqual(["Lehrling"]);
  });
});

describe("Hinweise auf Zuschlag und Rabatt", () => {
  it.each([
    ["Montag 07:00 bis 18:00", "2026-03-02", "07:00", 11, false],
    ["Montag bis 18:15", "2026-03-02", "17:00", 1.25, true],
    ["Montag ab 06:45", "2026-03-02", "06:45", 1, true],
    ["Samstag mittags", "2026-03-07", "12:00", 1, true],
    ["Sonntag mittags", "2026-03-08", "12:00", 1, true],
  ])("%s", (_name, datum, beginn, stunden, erwartet) => {
    expect(istNotdienstzeit({ datum: new Date(datum), beginn, stunden })).toBe(erwartet);
  });

  it("meldet Rabatt nur bei Firmen über 5.000 € Einkaufspreis", () => {
    expect(istRabattfall("Firma", [posten(1, 1, 500_000)])).toBe(false);
    expect(istRabattfall("Firma", [posten(1, 1, 500_000), posten(2, 1, 1)])).toBe(true);
    expect(istRabattfall("Privat", [posten(1, 2, 500_000)])).toBe(false);
  });
});

describe("Abrechnen", () => {
  let auftrag: number;
  let einsatz: number;
  let kabel: number;
  let geselle: Person;

  beforeEach(async () => {
    await db.rechnungsposition.deleteMany();
    await db.rechnung.deleteMany();
    await db.stundensatz.deleteMany();
    await db.materialverbrauch.deleteMany();
    await db.material.deleteMany();
    await db.einsatz.deleteMany();
    await db.auftrag.deleteMany();
    await db.kunde.deleteMany();
    await db.mitarbeiter.deleteMany();
    geselle = await db.mitarbeiter.create({
      data: { name: "Gero", qualifikation: "Geselle", rolle: "Monteur" },
    });
    auftrag = (
      await db.auftrag.create({
        data: {
          auftragsart: "Reparatur",
          beschreibung: "Sicherung",
          eingegangenAm: DATUM,
          geschaetzteKosten: 20_000,
          status: "eingeplant",
          kunde: {
            create: {
              name: "Testkunde",
              adresse: "Teststraße 1",
              kundentyp: "Privat",
              kundeSeit: DATUM,
            },
          },
        },
      })
    ).auftragNr;
    einsatz = (
      await db.einsatz.create({
        data: {
          auftragNr: auftrag,
          mitarbeiterNr: geselle.mitarbeiterNr,
          datum: DATUM,
          beginn: "08:00",
          stunden: 2,
          erfasstAm: DATUM,
        },
      })
    ).einsatzId;
    kabel = (
      await db.material.create({
        data: { bezeichnung: "Kabel", einheit: "m", einkaufspreis: 100, lagerbestand: 50 },
      })
    ).materialNr;
    await erfasseMaterial(db, einsatz, geselle, { materialNr: kabel, menge: 10 });
    await speichereStundensaetze(db, SAETZE);
  });

  const BETRAG = 13_000;
  const erledige = () => erledigeAuftrag(db, einsatz, geselle);
  const rechneAb = (betrag = BETRAG) =>
    erstelleRechnung(db, auftrag, betrag, new Date("2026-03-20T23:30:00Z"));
  const status = async () =>
    (await db.auftrag.findUniqueOrThrow({ where: { auftragNr: auftrag } })).status;

  it("erstellt die Rechnung, fällig nach 14 Tagen, und schließt den Auftrag ab", async () => {
    await erledige();
    await rechneAb();
    expect(await status()).toBe("abgerechnet");
    const rechnung = await findeRechnung(db, auftrag);
    // 23:30 UTC ist in Deutschland schon der nächste Tag.
    expect(rechnung).toMatchObject({
      betrag: BETRAG,
      kundenname: "Testkunde",
      rechnungsdatum: new Date("2026-03-21"),
      faelligAm: new Date("2026-04-04"),
    });
    expect(rechnung?.positionen.map((p) => p.betrag)).toEqual([11_700, 1_300]);
  });

  it("geht nur bei erledigten Aufträgen und nur einmal", async () => {
    await expect(rechneAb()).rejects.toThrow(/erst, wenn er erledigt/);
    await erledige();
    await rechneAb();
    await expect(rechneAb()).rejects.toThrow(/schon abgerechnet/);
    expect(await db.rechnung.count()).toBe(1);
  });

  it("legt bei gleichzeitigen Klicks nur eine Rechnung an", async () => {
    await erledige();
    const ergebnisse = await Promise.allSettled([rechneAb(), rechneAb()]);
    expect(ergebnisse.filter((e) => e.status === "fulfilled")).toHaveLength(1);
    expect(await db.rechnung.count()).toBe(1);
  });

  it("verlangt alle nötigen Stundensätze", async () => {
    await erledige();
    await db.stundensatz.delete({ where: { qualifikation: "Geselle" } });
    await expect(rechneAb()).rejects.toThrow(/Stundensatz für: Geselle/);
    expect(await status()).toBe("erledigt");
  });

  it("lehnt ab, wenn sich der Betrag seit der Vorschau geändert hat", async () => {
    await erledige();
    await speichereStundensaetze(db, { ...SAETZE, Geselle: 6000 });
    await expect(rechneAb()).rejects.toThrow(/inzwischen geändert/);
    expect(await db.rechnung.count()).toBe(0);
  });

  it("nimmt den Einkaufspreis vom Tag des Einbaus", async () => {
    await db.material.update({
      where: { materialNr: kabel },
      data: { einkaufspreis: 999 },
    });
    const { verbrauchId } = await db.materialverbrauch.findFirstOrThrow();
    await aendereVerbrauch(db, einsatz, geselle, verbrauchId, 20);
    const { betrag } = berechneRechnung(
      await ladeLeistung(db, auftrag),
      await ladeStundensaetze(db),
    );
    expect(betrag).toBe(11_700 + 2_600);
  });

  it("übernimmt einen korrigierten Preis, wenn das Material neu erfasst wird", async () => {
    await erledige();
    await db.material.update({
      where: { materialNr: kabel },
      data: { einkaufspreis: 200 },
    });
    await oeffneAuftragWieder(db, auftrag);
    const { verbrauchId } = await db.materialverbrauch.findFirstOrThrow();
    await aendereVerbrauch(db, einsatz, geselle, verbrauchId, 0);
    await erfasseMaterial(db, einsatz, geselle, { materialNr: kabel, menge: 10 });
    await erledige();
    await rechneAb(11_700 + 2_600);
  });

  it("bleibt unverändert, wenn sich später Sätze, Preise oder Kundendaten ändern", async () => {
    await erledige();
    await rechneAb();
    const vorher = await findeRechnung(db, auftrag);
    await speichereStundensaetze(db, { Lehrling: 1, Geselle: 1, Meister: 1 });
    await db.material.update({
      where: { materialNr: kabel },
      data: { einkaufspreis: 1, bezeichnung: "Anders" },
    });
    const kunde = await db.kunde.findFirstOrThrow();
    await aendereKunde(db, kunde.kundenNr, {
      name: "Neuer Name",
      adresse: "Neu 2",
      kundentyp: "Firma",
      stammkunde: true,
      kundeSeit: DATUM,
    });
    expect(await findeRechnung(db, auftrag)).toEqual(vorher);
  });

  it("sperrt den Auftrag danach", async () => {
    const { kundenNr } = await db.kunde.findFirstOrThrow();
    await erledige();
    await rechneAb();
    await expect(oeffneAuftragWieder(db, auftrag)).rejects.toThrow(/abgerechnet/);
    await expect(
      erfasseMaterial(db, einsatz, geselle, { materialNr: kabel, menge: 1 }),
    ).rejects.toThrow(/abgerechnet/);
    await expect(
      aendereAuftrag(db, auftrag, {
        auftrag: {
          auftragsart: "Reparatur",
          beschreibung: "Anders",
          eingegangenAm: DATUM,
          faelligAm: null,
          geschaetzteKosten: 1,
        },
        kunde: { kundeModus: "bestehend", kundenNr },
      }),
    ).rejects.toThrow(/schon abgerechnet/);
  });

  it("zeigt Monteuren weiterhin keine Preise", async () => {
    await erledige();
    await rechneAb();
    const daten = JSON.stringify(await ladeErfassung(db, einsatz, geselle));
    expect(daten).not.toMatch(/preis|betrag|stundensatz|rechnung|13000|11700/i);
  });
});

it("verlangt für jede Qualifikation einen Satz über null", () => {
  const gut = { Lehrling: "30", Geselle: "58,50", Meister: "75" };
  expect(stundensatzdaten.parse(gut)).toEqual(SAETZE);
  for (const falsch of ["", "0", "-5", "abc", "1.000"]) {
    expect(stundensatzdaten.safeParse({ ...gut, Geselle: falsch }).success, falsch).toBe(false);
  }
});
