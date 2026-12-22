import { afterAll, beforeEach, describe, expect, it } from "vitest";
import type { Qualifikation, Rolle } from "@/lib/auswahl";
import {
  aendereEinsatz,
  ladeEinsaetze,
  ladeNichtEingeplante,
  nachTeams,
  planeEinsatz,
  sageEinsatzAb,
} from "@/lib/einsaetze";
import { einsatzdaten } from "@/lib/einsatz-eingabe";
import { formatUhrzeit } from "@/lib/einsatzregeln";
import { formatZeitpunkt } from "@/lib/format";
import { kundendaten } from "@/lib/kunde-eingabe";
import { aendereKunde } from "@/lib/kunden";
import {
  aendereMitarbeiter,
  legeErstenInhaberAn,
  legeMitarbeiterAn,
} from "@/lib/mitarbeiter";
import { mitarbeiterdaten } from "@/lib/mitarbeiter-eingabe";
import { darf } from "@/lib/rechte";
import { kalenderwoche, montag } from "@/lib/woche";
import { neueTestdatenbank } from "./testdatenbank";

const { db, aufraeumen } = neueTestdatenbank();
afterAll(aufraeumen);

let auftrag: number;
let zweiterAuftrag: number;
let lehrling: number;
let geselle: number;
let meister: number;

const person = async (
  name: string,
  qualifikation: Qualifikation | null,
  rolle: Rolle = "Monteur",
) => (await legeMitarbeiterAn(db, { name, qualifikation, rolle })).mitarbeiterNr;

const neuerAuftrag = async () =>
  (
    await db.auftrag.create({
      data: {
        auftragsart: "Reparatur",
        beschreibung: "Test",
        eingegangenAm: new Date("2026-03-01"),
        geschaetzteKosten: 20000,
        kunde: {
          create: {
            name: "Testkunde",
            adresse: "Teststraße 1",
            kundentyp: "Privat",
            kundeSeit: new Date("2026-03-01"),
          },
        },
      },
    })
  ).auftragNr;

beforeEach(async () => {
  await db.einsatz.deleteMany();
  await db.auftrag.deleteMany();
  await db.kunde.deleteMany();
  await db.mitarbeiter.deleteMany();
  auftrag = await neuerAuftrag();
  zweiterAuftrag = await neuerAuftrag();
  lehrling = await person("Lara Lehrling", "Lehrling");
  geselle = await person("Gero Geselle", "Geselle");
  meister = await person("Mia Meister", "Meister", "Inhaber");
});

const zeit = (
  team: number[],
  beginn = "08:00",
  stunden = "4",
  datum = "2026-03-02",
) => einsatzdaten.parse({ datum, beginn, stunden, team });

const ersterEinsatz = async (auftragNr = auftrag) =>
  (await db.einsatz.findFirstOrThrow({ where: { auftragNr } })).einsatzId;
const stand = (auftragNr = auftrag) =>
  db.auftrag.findUniqueOrThrow({ where: { auftragNr } });

describe("BR1 Lehrlinge nie allein", () => {
  it("lehnt einen Lehrling allein ab und speichert nichts", async () => {
    await expect(planeEinsatz(db, auftrag, zeit([lehrling]))).rejects.toThrow(
      /Lara Lehrling ist Lehrling/,
    );
    expect(await db.einsatz.count()).toBe(0);
    expect((await stand()).status).toBe("offen");
  });

  it("erlaubt ihn mit Geselle oder mit Meister", async () => {
    await planeEinsatz(db, auftrag, zeit([lehrling, geselle]));
    await planeEinsatz(db, zweiterAuftrag, zeit([lehrling, meister], "13:00"));
    expect(await db.einsatz.count()).toBe(4);
  });

  it("zählt einen zweiten Lehrling nicht als Begleitung", async () => {
    const zweiter = await person("Leo Lehrling", "Lehrling");
    await expect(
      planeEinsatz(db, auftrag, zeit([lehrling, zweiter])),
    ).rejects.toThrow(/Lehrling/);
  });

  it("zählt keinen Gesellen, der bei einem anderen Auftrag ist", async () => {
    await planeEinsatz(db, zweiterAuftrag, zeit([geselle]));
    await expect(planeEinsatz(db, auftrag, zeit([lehrling]))).rejects.toThrow();
  });

  it("verlangt Begleitung für die ganze Zeit, auch abwechselnd ohne Lücke", async () => {
    await planeEinsatz(db, auftrag, zeit([geselle], "08:00", "2"));
    await expect(planeEinsatz(db, auftrag, zeit([lehrling]))).rejects.toThrow();
    await planeEinsatz(db, auftrag, zeit([meister], "10:15", "2"));
    await expect(planeEinsatz(db, auftrag, zeit([lehrling]))).rejects.toThrow();
    await planeEinsatz(db, auftrag, zeit([geselle], "10:00", "1"));
    await planeEinsatz(db, auftrag, zeit([lehrling]));
  });

  it("verhindert, dass die Begleitung später abgezogen, verschoben oder abgesagt wird", async () => {
    await planeEinsatz(db, auftrag, zeit([lehrling, geselle]));
    const id = await ersterEinsatz();
    await expect(aendereEinsatz(db, id, zeit([lehrling]))).rejects.toThrow();
    expect(await db.einsatz.count()).toBe(2);

    // Begleitung mit eigener, längerer Zeit ist ein eigener Einsatz.
    await db.einsatz.updateMany({
      where: { mitarbeiterNr: geselle },
      data: { stunden: 6 },
    });
    const begleitung = await db.einsatz.findFirstOrThrow({
      where: { mitarbeiterNr: geselle },
    });
    await expect(
      aendereEinsatz(db, begleitung.einsatzId, zeit([geselle], "12:00")),
    ).rejects.toThrow();
    await expect(sageEinsatzAb(db, begleitung.einsatzId)).rejects.toThrow();
    expect(await db.einsatz.count()).toBe(2);
  });

  it("gilt auch, wenn die Begleitung zum Lehrling geändert wird", async () => {
    await planeEinsatz(db, auftrag, zeit([lehrling, geselle]));
    await expect(
      aendereMitarbeiter(db, geselle, {
        name: "Gero Geselle",
        qualifikation: "Lehrling",
        rolle: "Monteur",
      }),
    ).rejects.toMatchObject({ feld: "qualifikation" });
  });
});

describe("Doppelbelegung", () => {
  it("lehnt Überschneidungen ab und nennt den anderen Auftrag", async () => {
    await planeEinsatz(db, auftrag, zeit([geselle]));
    await expect(
      planeEinsatz(db, zweiterAuftrag, zeit([geselle], "11:00")),
    ).rejects.toThrow(/08:00–12:00.*A-/);
    await expect(
      planeEinsatz(db, auftrag, zeit([geselle])),
    ).rejects.toThrow(/schon beim Auftrag/);
  });

  it("erlaubt Einsätze direkt hintereinander", async () => {
    await planeEinsatz(db, auftrag, zeit([geselle]));
    await planeEinsatz(db, zweiterAuftrag, zeit([geselle], "12:00"));
  });

  it("erkennt Einsätze über Mitternacht", async () => {
    await planeEinsatz(db, auftrag, zeit([geselle], "22:00", "5"));
    await expect(
      planeEinsatz(
        db,
        zweiterAuftrag,
        zeit([geselle], "02:00", "1", "2026-03-03"),
      ),
    ).rejects.toThrow();
  });

  it("stört sich beim Verschieben nicht am eigenen alten Einsatz", async () => {
    await planeEinsatz(db, auftrag, zeit([lehrling, geselle]));
    await aendereEinsatz(
      db,
      await ersterEinsatz(),
      zeit([lehrling, meister], "09:00"),
    );
    const einsaetze = await ladeEinsaetze(db, { auftragNr: auftrag });
    expect(einsaetze.map((e) => [e.mitarbeiter.name, e.beginn])).toEqual([
      ["Lara Lehrling", "09:00"],
      ["Mia Meister", "09:00"],
    ]);
  });
});

describe("Status und Termin", () => {
  it("folgen aus den Einsätzen", async () => {
    await planeEinsatz(db, auftrag, zeit([geselle], "10:00", "1", "2026-07-02"));
    await planeEinsatz(db, auftrag, zeit([geselle], "07:30", "1", "2026-07-01"));
    const geplant = await stand();
    expect(geplant.status).toBe("eingeplant");
    expect(formatZeitpunkt(geplant.termin!)).toMatch(/01\.07\.2026.*07:30/);
    expect((await ladeNichtEingeplante(db)).map((a) => a.auftragNr)).toEqual([
      zweiterAuftrag,
    ]);

    await sageEinsatzAb(db, await ersterEinsatz());
    expect((await stand()).status).toBe("eingeplant");
    await sageEinsatzAb(db, await ersterEinsatz());
    expect(await stand()).toMatchObject({ status: "offen", termin: null });
  });

  it("lässt erledigte Aufträge nicht mehr planen", async () => {
    await planeEinsatz(db, auftrag, zeit([geselle]));
    await db.auftrag.update({
      where: { auftragNr: auftrag },
      data: { status: "erledigt" },
    });
    await expect(
      planeEinsatz(db, auftrag, zeit([meister])),
    ).rejects.toThrow(/schon erledigt/);
    await expect(sageEinsatzAb(db, await ersterEinsatz())).rejects.toThrow();
  });
});

describe("Plan ansehen", () => {
  it("zeigt Monteuren nur eigene Einsätze mit Ort und Aufgabe", async () => {
    await planeEinsatz(db, auftrag, zeit([lehrling, geselle]));
    await planeEinsatz(db, zweiterAuftrag, zeit([meister]));
    const eigene = await ladeEinsaetze(db, { mitarbeiterNr: lehrling });
    expect(eigene).toHaveLength(1);
    expect(Object.keys(eigene[0].auftrag).sort()).toEqual([
      "auftragNr",
      "auftragsart",
      "beschreibung",
      "kunde",
      "status",
    ]);
  });

  it("fasst Teams zusammen und grenzt auf den Zeitraum ein", async () => {
    await planeEinsatz(db, auftrag, zeit([lehrling, geselle]));
    await planeEinsatz(db, zweiterAuftrag, zeit([meister], "08:00", "1", "2026-03-09"));
    const woche = await ladeEinsaetze(db, {
      von: new Date("2026-03-02"),
      bis: new Date("2026-03-08"),
    });
    expect(nachTeams(woche).map((e) => e.team)).toEqual([
      ["Lara Lehrling", "Gero Geselle"],
    ]);
  });
});

describe("Mitarbeiter und Kunden", () => {
  it("plant niemanden ohne Qualifikation ein", async () => {
    const buero = await person("Bea Büro", null, "Buero");
    await expect(planeEinsatz(db, auftrag, zeit([buero]))).rejects.toThrow();
  });

  it("verlangt für Monteure eine Qualifikation, für das Büro nicht", () => {
    const daten = { name: "Test", qualifikation: "" };
    expect(
      mitarbeiterdaten.safeParse({ ...daten, rolle: "Monteur" }).success,
    ).toBe(false);
    expect(mitarbeiterdaten.safeParse({ ...daten, rolle: "Buero" }).success).toBe(
      true,
    );
  });

  it("behält immer mindestens einen Inhaber", async () => {
    await expect(
      aendereMitarbeiter(db, meister, {
        name: "Mia Meister",
        qualifikation: "Meister",
        rolle: "Monteur",
      }),
    ).rejects.toMatchObject({ feld: "rolle" });
  });

  it("legt den ersten Inhaber nur an, solange es niemanden gibt", async () => {
    const eingabe = { name: "Test", qualifikation: null };
    await expect(legeErstenInhaberAn(db, eingabe)).rejects.toThrow();
    await db.mitarbeiter.deleteMany();
    expect((await legeErstenInhaberAn(db, eingabe)).rolle).toBe("Inhaber");
  });

  it("ändert Kundendaten", async () => {
    const { kundenNr } = await stand();
    await aendereKunde(
      db,
      kundenNr,
      kundendaten.parse({
        name: "Neuer Name",
        adresse: "Neue Straße 2",
        kundentyp: "Firma",
        stammkunde: "on",
        kundeSeit: "2020-01-01",
      }),
    );
    expect(
      await db.kunde.findUnique({ where: { kundenNr } }),
    ).toMatchObject({ name: "Neuer Name", kundentyp: "Firma", stammkunde: true });
  });
});

describe("Rechte", () => {
  it.each([
    ["Inhaber", { auftraege: true, ganzerPlan: true, material: true, planen: true, mitarbeiter: true, unterschreiben: true, abrechnen: true, zuschlagErlassen: true, rabatt: true }],
    ["Planung", { auftraege: true, ganzerPlan: true, material: true, planen: true, mitarbeiter: false, unterschreiben: false, abrechnen: false, zuschlagErlassen: false, rabatt: false }],
    ["Buero", { auftraege: true, ganzerPlan: true, material: true, planen: false, mitarbeiter: false, unterschreiben: false, abrechnen: true, zuschlagErlassen: false, rabatt: false }],
    ["Monteur", { auftraege: false, ganzerPlan: false, material: false, planen: false, mitarbeiter: false, unterschreiben: false, abrechnen: false, zuschlagErlassen: false, rabatt: false }],
  ] as const)("%s", (rolle, erwartet) => {
    for (const recht of ["auftraege", "ganzerPlan", "material", "planen", "mitarbeiter", "unterschreiben", "abrechnen", "zuschlagErlassen", "rabatt"] as const) {
      expect(darf(rolle, recht), recht).toBe(erwartet[recht]);
    }
  });
});

describe("Eingaben und Kalender", () => {
  it("nimmt Komma und Punkt, aber nur Viertelstunden", () => {
    const pruefe = (stunden: string) =>
      einsatzdaten.safeParse({
        datum: "2026-03-02",
        beginn: "08:00",
        stunden,
        team: ["1"],
      });
    expect(pruefe("2,5").data?.stunden).toBe(2.5);
    expect(pruefe("0.25").success).toBe(true);
    for (const wert of ["", "0", "-1", "2,3", "25", "abc"]) {
      expect(pruefe(wert).success, wert).toBe(false);
    }
  });

  it("rechnet Uhrzeiten, Wochen und Kalenderwochen richtig", () => {
    const datum = new Date("2026-03-02");
    expect(formatUhrzeit({ datum, beginn: "22:30", stunden: 2.25 })).toBe(
      "22:30–00:45",
    );
    expect(montag(new Date("2026-03-08"))).toEqual(datum);
    expect(kalenderwoche(new Date("2026-12-31"))).toBe(53);
    expect(kalenderwoche(new Date("2027-01-03"))).toBe(53);
    expect(kalenderwoche(new Date("2027-01-04"))).toBe(1);
  });
});
