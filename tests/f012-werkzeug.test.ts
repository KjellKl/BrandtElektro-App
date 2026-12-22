import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { Regelverstoss } from "@/lib/eingabe";
import { darf } from "@/lib/rechte";
import {
  aendereWerkzeug,
  entferneWerkzeug,
  findeWerkzeug,
  gibWerkzeugZurueck,
  legeWerkzeugAn,
  nimmWerkzeug,
  sucheWerkzeug,
} from "@/lib/werkzeug";
import { neuesWerkzeug, werkzeugdaten } from "@/lib/werkzeug-eingabe";
import { neueTestdatenbank } from "./testdatenbank";

describe("Formular", () => {
  it("braucht eine Bezeichnung und einen Platz, leer heißt Werkstatt", () => {
    expect(neuesWerkzeug.safeParse({ bezeichnung: " " }).success).toBe(false);
    const mit = (mitarbeiterNr?: string) =>
      werkzeugdaten.safeParse({ bezeichnung: "Leiter", mitarbeiterNr }).data?.mitarbeiterNr;
    expect(mit("")).toBeNull();
    expect(mit("3")).toBe(3);
    expect(["0", "-1", "1.5", "x", undefined].map(mit)).toEqual(Array(5).fill(undefined));
  });

  it("nur Planung und Inhaber legen an, ändern und löschen", () => {
    expect(
      (["Inhaber", "Planung", "Buero", "Monteur"] as const).map((r) => darf(r, "werkzeugPflegen")),
    ).toEqual([true, true, false, false]);
  });
});

describe("Werkzeug (R6)", () => {
  const { db, aufraeumen } = neueTestdatenbank();
  afterAll(aufraeumen);
  // 23:30 Uhr UTC ist in Deutschland schon der nächste Tag.
  const ABENDS = new Date("2027-03-02T23:30:00Z");
  const SPAETER = new Date("2027-03-08T09:00:00Z");
  let mia: number;
  let leo: number;
  let nr: number;

  const meldung = (arbeit: Promise<unknown>) =>
    arbeit.then(
      () => null,
      (fehler) =>
        fehler instanceof Regelverstoss ? `${fehler.feld}: ${fehler.message}` : String(fehler),
    );
  const stand = async (werkzeugNr = nr) => {
    const { standort, entnommenAm, mitarbeiterNr } = (await findeWerkzeug(db, werkzeugNr))!;
    return [standort, mitarbeiterNr, entnommenAm?.toISOString().slice(0, 10) ?? null];
  };
  const WERKSTATT = ["Werkstatt", null, null];

  beforeEach(async () => {
    await db.werkzeug.deleteMany();
    await db.mitarbeiter.deleteMany();
    const person = async (name: string) =>
      (await db.mitarbeiter.create({ data: { name, rolle: "Monteur", qualifikation: "Geselle" } }))
        .mitarbeiterNr;
    mia = await person("Mia Müller");
    leo = await person("Leo");
    nr = (await legeWerkzeugAn(db, { bezeichnung: "Bohrhammer 1" })).werkzeugNr;
  });

  it("neues Werkzeug liegt in der Werkstatt", async () => {
    expect(await stand()).toEqual(WERKSTATT);
  });

  it("entnehmen und zurückgeben, es zählt der Kalendertag in Deutschland", async () => {
    await nimmWerkzeug(db, nr, mia, null, ABENDS);
    expect(await stand()).toEqual(["Bus", mia, "2027-03-03"]);
    await gibWerkzeugZurueck(db, nr, mia);
    expect(await stand()).toEqual(WERKSTATT);
  });

  it("eine Person kann mehrere Werkzeuge haben", async () => {
    const zweites = await legeWerkzeugAn(db, { bezeichnung: "Leiter" });
    await nimmWerkzeug(db, nr, mia, null);
    await nimmWerkzeug(db, zweites.werkzeugNr, mia, null);
    expect(await db.werkzeug.count({ where: { mitarbeiterNr: mia } })).toBe(2);
  });

  it("übernehmen: danach hat es nur noch die neue Person, das Datum beginnt neu", async () => {
    await nimmWerkzeug(db, nr, mia, null, ABENDS);
    await nimmWerkzeug(db, nr, leo, mia, SPAETER);
    expect(await stand()).toEqual(["Bus", leo, "2027-03-08"]);
  });

  it("tippen zwei gleichzeitig, bekommt es einer und der andere eine Meldung", async () => {
    const ergebnisse = await Promise.all([
      meldung(nimmWerkzeug(db, nr, mia, null)),
      meldung(nimmWerkzeug(db, nr, leo, null)),
    ]);
    const [, bei] = await stand();
    const erwartet = bei === mia ? "Mia Müller" : "Leo";
    expect(ergebnisse.filter(Boolean)).toEqual([`werkzeug: Inzwischen hat es ${erwartet}.`]);
  });

  it("wurde es inzwischen zurückgebracht, sagt die Meldung das", async () => {
    expect(await meldung(nimmWerkzeug(db, nr, leo, mia))).toBe(
      "werkzeug: Es liegt inzwischen in der Werkstatt.",
    );
    expect(await stand()).toEqual(WERKSTATT);
  });

  it("doppeltes Tippen schadet nicht und ändert das Datum nicht", async () => {
    await nimmWerkzeug(db, nr, mia, null, ABENDS);
    await nimmWerkzeug(db, nr, mia, null, SPAETER);
    expect(await stand()).toEqual(["Bus", mia, "2027-03-03"]);
    await gibWerkzeugZurueck(db, nr, mia);
    await gibWerkzeugZurueck(db, nr, mia);
    expect(await stand()).toEqual(WERKSTATT);
  });

  it("zurückgeben kann nur, wer es hat", async () => {
    await nimmWerkzeug(db, nr, mia, null, ABENDS);
    expect(await meldung(gibWerkzeugZurueck(db, nr, leo))).toBe(
      "werkzeug: Inzwischen hat es Mia Müller.",
    );
    expect(await stand()).toEqual(["Bus", mia, "2027-03-03"]);
  });

  it("Planung trägt für andere ein, Umbenennen lässt Platz und Datum stehen", async () => {
    await aendereWerkzeug(db, nr, null, { bezeichnung: "Hammer", mitarbeiterNr: leo }, ABENDS);
    expect(await stand()).toEqual(["Bus", leo, "2027-03-03"]);
    await aendereWerkzeug(db, nr, leo, { bezeichnung: "Hammer 2", mitarbeiterNr: leo }, SPAETER);
    expect(await stand()).toEqual(["Bus", leo, "2027-03-03"]);
    await aendereWerkzeug(db, nr, leo, { bezeichnung: "Hammer 2", mitarbeiterNr: null });
    expect(await stand()).toEqual(WERKSTATT);
    expect((await findeWerkzeug(db, nr))?.bezeichnung).toBe("Hammer 2");
  });

  it("ein altes Formular überschreibt nicht, wer es inzwischen hat", async () => {
    await nimmWerkzeug(db, nr, mia, null, ABENDS);
    expect(
      await meldung(aendereWerkzeug(db, nr, null, { bezeichnung: "Neu", mitarbeiterNr: leo })),
    ).toBe("mitarbeiterNr: Inzwischen hat es Mia Müller.");
    expect((await findeWerkzeug(db, nr))?.bezeichnung).toBe("Bohrhammer 1");
    // Nur der Name geändert: Der neue Platz bleibt.
    await aendereWerkzeug(db, nr, null, { bezeichnung: "Neu", mitarbeiterNr: null });
    expect(await stand()).toEqual(["Bus", mia, "2027-03-03"]);
  });

  it("löschen, danach lässt es sich nicht mehr entnehmen", async () => {
    await entferneWerkzeug(db, nr);
    expect(await sucheWerkzeug(db)).toEqual([]);
    await expect(nimmWerkzeug(db, nr, mia, null)).rejects.toMatchObject({ code: "P2025" });
  });

  it("findet nach Werkzeug, Nummer, Person und Standort, sortiert wie erwartet", async () => {
    await legeWerkzeugAn(db, { bezeichnung: "Bohrhammer 10" });
    await legeWerkzeugAn(db, { bezeichnung: "Bohrhammer 2" });
    await nimmWerkzeug(db, nr, mia, null);
    const namen = async (filter?: Parameters<typeof sucheWerkzeug>[1]) =>
      (await sucheWerkzeug(db, filter)).map((w) => w.bezeichnung);
    expect(await namen()).toEqual(["Bohrhammer 1", "Bohrhammer 2", "Bohrhammer 10"]);
    expect(await namen({ suche: "HAMMER 10" })).toEqual(["Bohrhammer 10"]);
    expect(await namen({ suche: "müller" })).toEqual(["Bohrhammer 1"]);
    expect(await namen({ suche: `w-${String(nr).padStart(4, "0")}` })).toEqual(["Bohrhammer 1"]);
    expect(await namen({ standort: "Bus" })).toEqual(["Bohrhammer 1"]);
    expect(await namen({ standort: "Werkstatt" })).toEqual(["Bohrhammer 2", "Bohrhammer 10"]);
  });
});
