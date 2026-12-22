import { afterAll, beforeEach, describe, expect, it } from "vitest";
import type { Qualifikation } from "@/lib/auswahl";
import { stundendaten } from "@/lib/einsatz-eingabe";
import {
  erfasseStunden,
  erledigeAuftrag,
  oeffneAuftragWieder,
  type Person,
} from "@/lib/erfassung";
import { tagAlsText } from "@/lib/format";
import { feiertageBerlin, nachAnfahrten, notdienstMinuten } from "@/lib/notdienst";
import {
  erstelleRechnung,
  ladeLeistung,
  ladeStundensaetze,
  setzeErlass,
  speichereStundensaetze,
} from "@/lib/rechnungen";
import { berechneRechnung } from "@/lib/rechnungsregel";
import { neueTestdatenbank } from "./testdatenbank";

const SAETZE = { Lehrling: 3000, Geselle: 5850, Meister: 7500 };
const MONTAG = "2026-03-02";

const zeit = (datum: string, beginn: string, stunden: number) => ({
  datum: new Date(datum),
  beginn,
  stunden,
});
const einsatz = (
  beginn: string,
  stunden: number,
  {
    datum = MONTAG,
    qualifikation = "Geselle" as Qualifikation,
    zuschlagErlassen = false,
  } = {},
) => ({ ...zeit(datum, beginn, stunden), zuschlagErlassen, mitarbeiter: { qualifikation } });
const rechne = (...einsaetze: ReturnType<typeof einsatz>[]) =>
  berechneRechnung(
    {
      einsaetze,
      materialverbrauch: [],
      kunde: { kundentyp: "Privat" },
      rabattEntscheidung: null,
    },
    SAETZE,
  );

describe("BR3 Notdienstzeit", () => {
  it.each([
    ["werktags 07:00 bis 18:00", MONTAG, "07:00", 11, 0],
    ["bis 18:15", MONTAG, "17:00", 1.25, 15],
    ["ab 06:45", MONTAG, "06:45", 1, 15],
    ["ganz am Abend", MONTAG, "18:00", 2, 120],
    ["über Mitternacht bis nach 7 Uhr", MONTAG, "23:00", 9, 480],
    ["volle 24 Stunden ab 7 Uhr", MONTAG, "07:00", 24, 780],
    ["Samstag mittags", "2026-03-07", "12:00", 1, 60],
    ["Sonntag mittags", "2026-03-08", "12:00", 1, 60],
    ["Sonntag 23:00 bis Montag 08:00", "2026-03-01", "23:00", 9, 480],
    ["Freitag 17:00 bis Samstag 09:00", "2026-03-06", "17:00", 16, 900],
    ["Feiertag am Werktag", "2026-04-03", "10:00", 2, 120],
    ["Abend vor dem Feiertag bis 9 Uhr", "2026-04-02", "22:00", 11, 660],
    ["Heiligabend mittags", "2026-12-24", "12:00", 1, 0],
    ["Silvester mittags", "2026-12-31", "12:00", 1, 0],
    ["Silvesternacht bis Neujahr 09:00", "2026-12-31", "23:00", 10, 600],
  ])("%s", (_name, datum, beginn, stunden, minuten) => {
    expect(notdienstMinuten(zeit(datum, beginn, stunden))).toBe(minuten);
  });

  it("kennt die zehn gesetzlichen Feiertage in Berlin", () => {
    expect(feiertageBerlin(2026).map(tagAlsText)).toEqual([
      "2026-01-01",
      "2026-03-08",
      "2026-04-03",
      "2026-04-06",
      "2026-05-01",
      "2026-05-14",
      "2026-05-25",
      "2026-10-03",
      "2026-12-25",
      "2026-12-26",
    ]);
  });

  it.each([
    [2024, "2024-04-01"],
    [2025, "2025-04-21"],
    [2027, "2027-03-29"],
    [2035, "2035-03-26"],
    [2038, "2038-04-26"],
  ])("berechnet Ostermontag %s", (jahr, ostermontag) => {
    expect(feiertageBerlin(jahr).map(tagAlsText)).toContain(ostermontag);
  });
});

describe("BR3 Zuschlag auf der Rechnung", () => {
  it("rechnet nur die Zeit im Notdienst mit 1,5 und dazu 80 € Anfahrt", () => {
    const { positionen, betrag } = rechne(einsatz("16:00", 2.5));
    expect(positionen.map((p) => [p.bezeichnung, p.menge, p.einzelpreis, p.betrag])).toEqual([
      ["Arbeitszeit Geselle", 2, 5850, 11_700],
      ["Arbeitszeit Geselle, Notdienst", 0.5, 8775, 4_388],
      ["Anfahrtspauschale Notdienst", 1, 8000, 8_000],
    ]);
    expect(betrag).toBe(24_088);
  });

  it("lässt die normale Zeile weg, wenn alles im Notdienst lag", () => {
    const { positionen } = rechne(einsatz("19:00", 1));
    expect(positionen.map((p) => p.art)).toEqual(["Arbeit", "Anfahrt"]);
  });

  it("berechnet tagsüber keinen Zuschlag", () => {
    expect(rechne(einsatz("08:00", 2)).betrag).toBe(11_700);
  });

  it("berechnet die Anfahrt je gemeinsamer Fahrt, nicht je Person", () => {
    const anfahrten = (...einsaetze: ReturnType<typeof einsatz>[]) =>
      rechne(...einsaetze).positionen.find((p) => p.art === "Anfahrt")?.menge;
    const lehrling = { qualifikation: "Lehrling" as const };
    expect(anfahrten(einsatz("19:00", 2), einsatz("19:00", 2, lehrling))).toBe(1);
    expect(anfahrten(einsatz("19:00", 2), einsatz("19:30", 1, lehrling))).toBe(1);
    expect(anfahrten(einsatz("19:00", 1), einsatz("21:00", 1))).toBe(2);
    expect(
      anfahrten(einsatz("19:00", 1), einsatz("19:00", 1, { datum: "2026-03-03" })),
    ).toBe(2);
    // Der Besuch am Vormittag löst keine Pauschale aus.
    expect(anfahrten(einsatz("08:00", 2), einsatz("19:00", 1))).toBe(1);
  });

  it("streicht beim Erlass höheren Satz und Anfahrt, nur für diese Anfahrt", () => {
    const erlassen = einsatz("19:00", 1, { zuschlagErlassen: true });
    expect(rechne(erlassen).positionen).toHaveLength(1);
    expect(rechne(erlassen).betrag).toBe(5_850);
    expect(rechne(erlassen, einsatz("22:00", 1)).betrag).toBe(5_850 + 8_775 + 8_000);
  });

  it("erlässt nichts, wenn jemand aus der Anfahrt nicht erfasst ist", () => {
    const [anfahrt] = nachAnfahrten([
      einsatz("19:00", 1, { zuschlagErlassen: true }),
      einsatz("19:00", 1),
    ]);
    expect(anfahrt).toMatchObject({ notdienst: true, erlassen: false });
  });
});

describe("Beginn erfassen und Zuschlag erlassen", () => {
  const { db, aufraeumen } = neueTestdatenbank();
  afterAll(aufraeumen);
  let auftrag: number;
  let geselle: Person;
  let lehrling: Person;
  let ids: number[];

  beforeEach(async () => {
    await db.rechnungsposition.deleteMany();
    await db.rechnung.deleteMany();
    await db.einsatz.deleteMany();
    await db.auftrag.deleteMany();
    await db.kunde.deleteMany();
    await db.mitarbeiter.deleteMany();
    await speichereStundensaetze(db, SAETZE);
    const person = (name: string, qualifikation: Qualifikation) =>
      db.mitarbeiter.create({ data: { name, qualifikation, rolle: "Monteur" } });
    geselle = await person("Gero", "Geselle");
    lehrling = await person("Lara", "Lehrling");
    const angelegt = await db.auftrag.create({
      data: {
        auftragsart: "Notdienst",
        beschreibung: "Kein Strom",
        eingegangenAm: new Date(MONTAG),
        geschaetzteKosten: 20_000,
        status: "eingeplant",
        kunde: {
          create: {
            name: "Testkunde",
            adresse: "Teststraße 1",
            kundentyp: "Privat",
            stammkunde: true,
            kundeSeit: new Date(MONTAG),
          },
        },
        einsaetze: {
          create: [geselle, lehrling].map(({ mitarbeiterNr }) => ({
            ...zeit(MONTAG, "17:00", 1),
            mitarbeiterNr,
          })),
        },
      },
      include: { einsaetze: true },
    });
    auftrag = angelegt.auftragNr;
    ids = angelegt.einsaetze.map((e) => e.einsatzId);
  });

  const DANACH = new Date("2026-03-03T09:00:00Z");
  const erfasse = async (beginn: string) => {
    await erfasseStunden(db, ids[0], geselle, { beginn, stunden: 1 }, DANACH);
    await erfasseStunden(db, ids[1], lehrling, { beginn, stunden: 1 }, DANACH);
    await erledigeAuftrag(db, ids[0], geselle);
  };
  const betrag = async () =>
    berechneRechnung(await ladeLeistung(db, auftrag), await ladeStundensaetze(db)).betrag;
  const OHNE = 5_850 + 3_000;
  const MIT = 8_775 + 4_500 + 8_000;

  it("nimmt den tatsächlichen Beginn, nicht den geplanten", async () => {
    await erfasse("18:00");
    expect(await betrag()).toBe(MIT);
  });

  it("W1: berechnet den Zuschlag auch bei Stammkunden, bis er erlassen wird", async () => {
    await erfasse("18:00");
    expect(await betrag()).toBe(MIT);
    await setzeErlass(db, ids[1], true);
    expect(await betrag()).toBe(OHNE);
    await setzeErlass(db, ids[0], false);
    expect(await betrag()).toBe(MIT);
  });

  it("macht eine ältere Vorschau ungültig", async () => {
    await erfasse("18:00");
    await setzeErlass(db, ids[0], true);
    await expect(erstelleRechnung(db, auftrag, MIT)).rejects.toThrow(/inzwischen geändert/);
    expect((await erstelleRechnung(db, auftrag, OHNE)).betrag).toBe(OHNE);
  });

  it("geht nur zwischen Erledigen und Abrechnen", async () => {
    await expect(setzeErlass(db, ids[0], true)).rejects.toThrow(/eingeplant/);
    await erfasse("18:00");
    await erstelleRechnung(db, auftrag, MIT);
    await expect(setzeErlass(db, ids[0], true)).rejects.toThrow(/abgerechnet/);
  });

  it("bleibt beim Wiederöffnen erhalten", async () => {
    await erfasse("18:00");
    await setzeErlass(db, ids[0], true);
    await oeffneAuftragWieder(db, auftrag);
    await erledigeAuftrag(db, ids[0], geselle);
    expect(await betrag()).toBe(OHNE);
  });

  it("verlangt beim Erfassen eine gültige Uhrzeit", () => {
    expect(stundendaten.safeParse({ beginn: "18:15", stunden: "1" }).success).toBe(true);
    for (const beginn of ["", "24:00", "8 Uhr", undefined]) {
      expect(stundendaten.safeParse({ beginn, stunden: "1" }).success).toBe(false);
    }
  });
});
