import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { aendereAuftrag } from "@/lib/auftraege";
import type { Kundentyp } from "@/lib/auswahl";
import { ladeErfassung, oeffneAuftragWieder, type Person } from "@/lib/erfassung";
import {
  entscheideRabatt,
  erstelleRechnung,
  findeRechnung,
  ladeLeistung,
  ladeStundensaetze,
  speichereStundensaetze,
} from "@/lib/rechnungen";
import { berechneRabatt, berechneRechnung } from "@/lib/rechnungsregel";
import { neueTestdatenbank } from "./testdatenbank";

const MONTAG = new Date("2026-03-02");
const posten = (materialNr: number, menge: number, einkaufspreis: number) => ({
  materialNr,
  menge,
  einkaufspreis,
  material: { bezeichnung: `Material ${materialNr}`, einheit: "Stück" },
});
const leistung = (
  materialverbrauch: ReturnType<typeof posten>[],
  rabattEntscheidung: boolean | null = null,
  kundentyp: Kundentyp = "Firma",
) => ({ kunde: { kundentyp }, materialverbrauch, rabattEntscheidung });

describe("BR2 Vorschlag", () => {
  it.each([
    ["genau 5.000,00 €", [posten(1, 1, 500_000)], false],
    ["5.000,01 €", [posten(1, 1, 500_001)], true],
    ["mehrere Materialien zusammen", [posten(1, 1, 300_000), posten(2, 1, 200_001)], true],
    // Mit 30 % Aufschlag wären es 6.499,99 €, es zählt aber der Einkaufspreis.
    ["4.999,99 € im Einkauf", [posten(1, 1, 499_999)], false],
    ["kein Material", [], false],
  ])("%s", (_name, material, erwartet) => {
    expect(berechneRabatt(leistung(material)) !== null).toBe(erwartet);
  });

  it("gilt nie für Privatkunden, auch nicht mit Entscheidung", () => {
    expect(berechneRabatt(leistung([posten(1, 1, 900_000)], true, "Privat"))).toBeNull();
  });

  it("sind 20 % vom Materialpreis mit Aufschlag", () => {
    expect(berechneRabatt(leistung([posten(1, 2, 300_000)]))).toEqual({
      einkauf: 600_000,
      betrag: 156_000,
      entscheidung: null,
    });
  });
});

describe("BR2 auf der Rechnung", () => {
  const einsatz = {
    datum: MONTAG,
    beginn: "17:00",
    stunden: 2,
    zuschlagErlassen: false,
    mitarbeiter: { qualifikation: "Geselle" as const },
  };
  const rechne = (entscheidung: boolean | null) =>
    berechneRechnung(
      { ...leistung([posten(1, 2, 300_000)], entscheidung), einsaetze: [einsatz] },
      { Geselle: 5000 },
    );
  const ARBEIT = 5_000 + 7_500 + 8_000;

  it("mindert nur das Material, nie Arbeit oder Anfahrt", () => {
    const { betrag, positionen } = rechne(true);
    expect(betrag).toBe(ARBEIT + 780_000 - 156_000);
    expect(positionen.at(-1)).toMatchObject({ art: "Rabatt", betrag: -156_000 });
  });

  it("steht ohne Zusage nicht auf der Rechnung", () => {
    for (const entscheidung of [null, false]) {
      const { betrag, positionen } = rechne(entscheidung);
      expect(betrag).toBe(ARBEIT + 780_000);
      expect(positionen.some((p) => p.art === "Rabatt")).toBe(false);
    }
  });

  it("rundet auf ganze Cent, die Summe geht auf", () => {
    const { betrag, positionen } = berechneRechnung(
      { ...leistung([posten(1, 1, 500_001), posten(2, 0.33, 77)], true), einsaetze: [] },
      {},
    );
    expect(positionen.map((p) => p.betrag)).toEqual([650_001, 33, -130_007]);
    expect(betrag).toBe(520_027);
  });
});

describe("Entscheidung des Inhabers", () => {
  const { db, aufraeumen } = neueTestdatenbank();
  afterAll(aufraeumen);
  let auftrag: number;
  let einsatz: number;
  let geselle: Person;
  let materialNr: number;

  beforeEach(async () => {
    await db.rechnungsposition.deleteMany();
    await db.rechnung.deleteMany();
    await db.materialverbrauch.deleteMany();
    await db.material.deleteMany();
    await db.einsatz.deleteMany();
    await db.auftrag.deleteMany();
    await db.kunde.deleteMany();
    await db.mitarbeiter.deleteMany();
    await speichereStundensaetze(db, { Lehrling: 3000, Geselle: 5000, Meister: 7000 });
    geselle = await db.mitarbeiter.create({
      data: { name: "Gero", qualifikation: "Geselle", rolle: "Monteur" },
    });
    materialNr = (
      await db.material.create({
        data: { bezeichnung: "Schrank", einheit: "Stück", einkaufspreis: 300_000, lagerbestand: 9 },
      })
    ).materialNr;
    const angelegt = await db.auftrag.create({
      data: {
        auftragsart: "Installation",
        beschreibung: "Schaltschrank",
        eingegangenAm: MONTAG,
        geschaetzteKosten: 100_000,
        status: "erledigt",
        kunde: {
          create: { name: "Firma", adresse: "Weg 1", kundentyp: "Firma", kundeSeit: MONTAG },
        },
        einsaetze: {
          create: {
            datum: MONTAG,
            beginn: "08:00",
            stunden: 2,
            erfasstAm: MONTAG,
            mitarbeiterNr: geselle.mitarbeiterNr,
          },
        },
        materialverbrauch: {
          create: { materialNr, menge: 2, einkaufspreis: 300_000, erfasstVon: geselle.mitarbeiterNr },
        },
      },
      include: { einsaetze: true },
    });
    auftrag = angelegt.auftragNr;
    einsatz = angelegt.einsaetze[0].einsatzId;
  });

  const OHNE = 10_000 + 780_000;
  const MIT = OHNE - 156_000;
  const betrag = async () =>
    berechneRechnung(await ladeLeistung(db, auftrag), await ladeStundensaetze(db)).betrag;
  const entscheidung = async () =>
    (await db.auftrag.findUniqueOrThrow({ where: { auftragNr: auftrag } })).rabattEntscheidung;

  it("fehlt sie, entsteht keine Rechnung", async () => {
    await expect(erstelleRechnung(db, auftrag, OHNE)).rejects.toThrow(/erst entscheiden/);
    expect(await db.rechnung.count()).toBe(0);
  });

  it("gewährt: steht mit Rabattzeile auf der Rechnung", async () => {
    await entscheideRabatt(db, auftrag, true);
    await erstelleRechnung(db, auftrag, MIT);
    const rechnung = await findeRechnung(db, { auftragNr: auftrag });
    expect(rechnung).toMatchObject({ betrag: MIT, rabattGewaehrt: true });
    expect(rechnung?.positionen.at(-1)).toMatchObject({ art: "Rabatt", betrag: -156_000 });
  });

  it("abgelehnt: Rechnung ohne Rabatt", async () => {
    await entscheideRabatt(db, auftrag, false);
    expect(await erstelleRechnung(db, auftrag, OHNE)).toMatchObject({
      betrag: OHNE,
      rabattGewaehrt: false,
    });
  });

  it("lässt sich ändern und macht eine ältere Vorschau ungültig", async () => {
    await entscheideRabatt(db, auftrag, true);
    await entscheideRabatt(db, auftrag, false);
    expect(await betrag()).toBe(OHNE);
    await expect(erstelleRechnung(db, auftrag, MIT)).rejects.toThrow(/inzwischen geändert/);
  });

  it("geht nur bei erledigten Aufträgen, die unter BR2 fallen", async () => {
    await db.materialverbrauch.updateMany({ data: { menge: 1 } });
    await expect(entscheideRabatt(db, auftrag, true)).rejects.toThrow(/nur für Firmenkunden/);
    await db.materialverbrauch.updateMany({ data: { menge: 2 } });
    await entscheideRabatt(db, auftrag, true);
    await erstelleRechnung(db, auftrag, MIT);
    await expect(entscheideRabatt(db, auftrag, false)).rejects.toThrow(/abgerechnet/);
  });

  it("verfällt beim Wiederöffnen", async () => {
    await entscheideRabatt(db, auftrag, true);
    await oeffneAuftragWieder(db, auftrag);
    expect(await entscheidung()).toBeNull();
  });

  it("verfällt, wenn der Auftrag einen anderen Kunden bekommt, sonst nicht", async () => {
    await entscheideRabatt(db, auftrag, true);
    const daten = {
      auftragsart: "Installation" as const,
      beschreibung: "Anders",
      eingegangenAm: MONTAG,
      faelligAm: null,
      geschaetzteKosten: 100_000,
    };
    const { kundenNr } = await db.kunde.findFirstOrThrow();
    await aendereAuftrag(db, auftrag, {
      auftrag: daten,
      kunde: { kundeModus: "bestehend", kundenNr },
    });
    expect(await entscheidung()).toBe(true);
    const anderer = await db.kunde.create({
      data: { name: "Andere", adresse: "Weg 2", kundentyp: "Firma", kundeSeit: MONTAG },
    });
    await aendereAuftrag(db, auftrag, {
      auftrag: daten,
      kunde: { kundeModus: "bestehend", kundenNr: anderer.kundenNr },
    });
    expect(await entscheidung()).toBeNull();
  });

  it("bleibt für Monteure unsichtbar", async () => {
    await entscheideRabatt(db, auftrag, true);
    expect(JSON.stringify(await ladeErfassung(db, einsatz, geselle))).not.toMatch(/rabatt|preis/i);
  });
});
