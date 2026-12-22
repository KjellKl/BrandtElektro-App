import { afterAll, beforeEach, describe, expect, it } from "vitest";
import {
  angebotsdaten,
  setzeUnterschrift,
  speichereAngebot,
} from "@/lib/angebote";
import { type Freigabe, pruefeFreigabe } from "@/lib/angebotsregel";
import { aendereAuftrag, legeAuftragAn } from "@/lib/auftraege";
import { pruefeAuftrag } from "@/lib/auftrag-eingabe";
import { aendereEinsatz, planeEinsatz } from "@/lib/einsaetze";
import { einsatzdaten } from "@/lib/einsatz-eingabe";
import {
  erfasseMaterial,
  erfasseStunden,
  ladeErfassung,
  type Person,
} from "@/lib/erfassung";
import { neueTestdatenbank } from "./testdatenbank";

const { db, aufraeumen } = neueTestdatenbank();
afterAll(aufraeumen);

let auftrag: number;
let geselle: Person;

beforeEach(async () => {
  await db.materialverbrauch.deleteMany();
  await db.material.deleteMany();
  await db.angebot.deleteMany();
  await db.einsatz.deleteMany();
  await db.auftrag.deleteMany();
  await db.kunde.deleteMany();
  await db.mitarbeiter.deleteMany();
  geselle = await db.mitarbeiter.create({
    data: { name: "Gero", qualifikation: "Geselle", rolle: "Monteur" },
  });
  auftrag = (await legeAuftragAn(db, formular({ geschaetzteKosten: "" })))
    .auftragNr;
});

function formular(felder: Record<string, unknown> = {}) {
  const ergebnis = pruefeAuftrag({
    auftragsart: "Installation",
    beschreibung: "Wallbox",
    eingegangenAm: "2026-03-01",
    kundeModus: "neu",
    name: "Testkunde",
    adresse: "Teststraße 1",
    kundentyp: "Privat",
    kundeSeit: "2026-03-01",
    ...felder,
  });
  if (!ergebnis.ok) throw new Error(JSON.stringify(ergebnis.fehler));
  return ergebnis.eingabe;
}

const schaetze = (cent: number | null) =>
  db.auftrag.update({
    where: { auftragNr: auftrag },
    data: { geschaetzteKosten: cent },
  });
const plane = (beginn = "08:00") =>
  planeEinsatz(
    db,
    auftrag,
    einsatzdaten.parse({
      datum: "2026-03-02",
      beginn,
      stunden: "2",
      team: [geselle.mitarbeiterNr],
    }),
  );
const angebot = () =>
  db.angebot.findUniqueOrThrow({ where: { auftragNr: auftrag } });
const unterschreibe = async (wer: "kunde" | "inhaber", wert = true) =>
  setzeUnterschrift(db, auftrag, wer, wert, (await angebot()).betrag);
const einsatzId = async () => (await db.einsatz.findFirstOrThrow()).einsatzId;
const erfasse = async () =>
  erfasseStunden(db, await einsatzId(), geselle, { beginn: "08:00", stunden: 2 }, new Date("2026-03-02T15:00Z"));

describe("BR4 Angebot ab 1.500 €", () => {
  const mit = (betrag: number, kunde = false, inhaber = false) => ({
    betrag,
    unterschriebenKunde: kunde,
    unterschriebenInhaber: inhaber,
  });
  it.each<[string, number | null, ReturnType<typeof mit> | null, Freigabe]>([
    ["ohne Schätzung", null, null, "schaetzung"],
    ["1.499,99 €", 149_999, null, "frei"],
    ["genau 1.500 €", 150_000, null, "angebot"],
    ["ohne Unterschrift", 150_000, mit(150_000), "beide"],
    ["nur Kunde", 150_000, mit(150_000, true), "inhaber"],
    ["nur Inhaber", 150_000, mit(150_000, false, true), "kunde"],
    ["beide", 150_000, mit(150_000, true, true), "frei"],
    ["Angebot höher als Schätzung", 100_000, mit(150_000), "beide"],
    ["Schätzung höher als Angebot", 150_000, mit(140_000), "beide"],
    ["kleines Angebot ohne Schätzung", null, mit(50_000), "frei"],
  ])("%s", (_name, geschaetzteKosten, angebot, erwartet) => {
    expect(pruefeFreigabe({ geschaetzteKosten, angebot })).toBe(erwartet);
  });

  it("lässt erst mit beiden Unterschriften einplanen", async () => {
    await expect(plane()).rejects.toThrow(/nicht geschätzt/);
    await schaetze(150_000);
    await expect(plane()).rejects.toThrow(/Angebot fehlt/);
    await speichereAngebot(db, auftrag, 160_000);
    await expect(plane()).rejects.toThrow(/Beide Unterschriften/);
    await unterschreibe("kunde");
    await expect(plane()).rejects.toThrow(/vom Inhaber/);
    expect(await db.einsatz.count()).toBe(0);
    await unterschreibe("inhaber");
    await plane();
    expect(await db.einsatz.count()).toBe(1);
  });

  it("sperrt das Erfassen, wenn die Schätzung nach dem Einplanen steigt", async () => {
    await schaetze(50_000);
    await plane();
    await schaetze(200_000);
    await expect(erfasse()).rejects.toThrow(/nicht freigegeben/);
    const { materialNr } = await db.material.create({
      data: { bezeichnung: "X", einheit: "m", einkaufspreis: 1, lagerbestand: 5 },
    });
    await expect(
      erfasseMaterial(db, await einsatzId(), geselle, { materialNr, menge: 1 }),
    ).rejects.toThrow(/nicht freigegeben/);

    await speichereAngebot(db, auftrag, 200_000);
    await unterschreibe("kunde");
    await unterschreibe("inhaber");
    await erfasse();
  });

  it("lässt vorhandene Einsätze trotz Sperre verschieben", async () => {
    await schaetze(50_000);
    await plane();
    await schaetze(200_000);
    await aendereEinsatz(
      db,
      await einsatzId(),
      einsatzdaten.parse({
        datum: "2026-03-09",
        beginn: "08:00",
        stunden: "2",
        team: [geselle.mitarbeiterNr],
      }),
    );
  });

  it("sperrt Einsätze aus der Zeit vor der Schätzung nicht", async () => {
    await schaetze(100);
    await plane();
    await schaetze(null);
    await erfasse();
  });

  it("zeigt Monteuren die Sperre, aber keine Beträge", async () => {
    await schaetze(50_000);
    await plane();
    await schaetze(234_567);
    await speichereAngebot(db, auftrag, 345_678);
    const daten = await ladeErfassung(db, await einsatzId(), geselle);
    expect(daten?.gesperrt).toBe(true);
    expect(JSON.stringify(daten)).not.toMatch(/234567|345678|betrag|kosten/i);
  });
});

describe("Angebot und Unterschriften", () => {
  beforeEach(async () => {
    await schaetze(200_000);
    await speichereAngebot(db, auftrag, 200_000);
    await unterschreibe("kunde");
    await unterschreibe("inhaber");
  });
  const beide = async () => {
    const { unterschriebenKunde, unterschriebenInhaber } = await angebot();
    return [unterschriebenKunde, unterschriebenInhaber];
  };

  it("verfallen bei neuem Betrag, nicht bei gleichem", async () => {
    await speichereAngebot(db, auftrag, 200_000);
    expect(await beide()).toEqual([true, true]);
    await speichereAngebot(db, auftrag, 210_000);
    expect(await beide()).toEqual([false, false]);
    expect(await db.angebot.count()).toBe(1);
  });

  it("verfallen, wenn sich Beschreibung, Auftragsart oder Kunde ändern, sonst nicht", async () => {
    const { kundenNr } = await db.kunde.findFirstOrThrow();
    const gleicherKunde = { kundeModus: "bestehend", kundenNr: String(kundenNr) };
    const kosten = { geschaetzteKosten: "2000" };
    await aendereAuftrag(
      db,
      auftrag,
      formular({ ...gleicherKunde, ...kosten, faelligAm: "2026-04-01" }),
    );
    expect(await beide()).toEqual([true, true]);
    await aendereAuftrag(
      db,
      auftrag,
      formular({ ...gleicherKunde, ...kosten, beschreibung: "Zwei Wallboxen" }),
    );
    expect(await beide()).toEqual([false, false]);
    await unterschreibe("kunde");
    await aendereAuftrag(
      db,
      auftrag,
      formular({
        ...gleicherKunde,
        ...kosten,
        beschreibung: "Zwei Wallboxen",
        auftragsart: "Wartung",
      }),
    );
    expect(await beide()).toEqual([false, false]);
    await unterschreibe("kunde");
    await aendereAuftrag(
      db,
      auftrag,
      formular({ auftragsart: "Wartung", ...kosten, beschreibung: "Zwei Wallboxen" }),
    );
    expect(await beide()).toEqual([false, false]);
  });

  it("gelten nur für den Betrag, den die Person gesehen hat", async () => {
    await speichereAngebot(db, auftrag, 300_000);
    await expect(
      setzeUnterschrift(db, auftrag, "inhaber", true, 200_000),
    ).rejects.toThrow(/inzwischen geändert/);
    expect(await beide()).toEqual([false, false]);
  });

  it("lassen sich nur vor Arbeitsbeginn zurücknehmen", async () => {
    await unterschreibe("kunde", false);
    expect(await beide()).toEqual([false, true]);
    await unterschreibe("kunde");
    await plane();
    await erfasse();
    await expect(unterschreibe("kunde", false)).rejects.toThrow(/schon begonnen/);
  });

  it("ändern sich nach dem Erledigen nicht mehr", async () => {
    await db.auftrag.update({
      where: { auftragNr: auftrag },
      data: { status: "erledigt" },
    });
    await expect(speichereAngebot(db, auftrag, 1)).rejects.toThrow(/schon erledigt/);
    await expect(unterschreibe("kunde", false)).rejects.toThrow(/schon erledigt/);
  });
});

describe("Eingaben", () => {
  it("nimmt die Schätzung freiwillig und in Cent", () => {
    expect(formular({ geschaetzteKosten: "" }).auftrag.geschaetzteKosten).toBeNull();
    expect(formular().auftrag.geschaetzteKosten).toBeNull();
    expect(
      formular({ geschaetzteKosten: "1499,99" }).auftrag.geschaetzteKosten,
    ).toBe(149_999);
    expect(() => formular({ geschaetzteKosten: "1.500" })).toThrow();
    expect(() => formular({ geschaetzteKosten: "-5" })).toThrow();
  });

  it("lässt die Schätzung nach dem Einplanen nicht mehr löschen", async () => {
    await schaetze(50_000);
    await plane();
    await expect(
      aendereAuftrag(db, auftrag, formular({ geschaetzteKosten: "" })),
    ).rejects.toMatchObject({ feld: "geschaetzteKosten" });
  });

  it("verlangt beim Angebot einen Betrag über null", () => {
    expect(angebotsdaten.safeParse({ betrag: "1850,50" }).data?.betrag).toBe(185_050);
    for (const betrag of ["", "0", "-1", "1.850"]) {
      expect(angebotsdaten.safeParse({ betrag }).success, betrag).toBe(false);
    }
  });
});
