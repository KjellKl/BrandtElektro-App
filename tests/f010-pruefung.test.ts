import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { speichereAngebot } from "@/lib/angebote";
import { pruefeFreigabe } from "@/lib/angebotsregel";
import { aendereAuftrag, findeAuftrag } from "@/lib/auftraege";
import { Regelverstoss } from "@/lib/eingabe";
import { erledigeAuftrag, ladeErfassung, oeffneAuftragWieder, type Person } from "@/lib/erfassung";
import {
  ohneAuftrag,
  pruefbeschreibung,
  pruefstand,
  type Pruefvertrag,
  stehtAn,
} from "@/lib/pruefregel";
import {
  faelligePruefungen,
  legePruefauftragAn,
  pruefauftragsdaten,
} from "@/lib/pruefungen";
import { erstelleRechnung } from "@/lib/rechnungen";
import { darf } from "@/lib/rechte";
import { neueTestdatenbank } from "./testdatenbank";

const t = (text: string) => new Date(text);
const vertrag = (teil: Partial<Pruefvertrag> = {}): Pruefvertrag => ({
  beginn: t("2025-01-01"),
  ende: null,
  letztePruefungNotlicht: t("2026-03-10"),
  letztePruefungStromkasten: t("2025-03-10"),
  auftraege: [],
  ...teil,
});
const faellig = (teil?: Partial<Pruefvertrag>) =>
  pruefstand(vertrag(teil)).map(({ faelligAm }) => faelligAm?.toISOString().slice(0, 10) ?? null);

describe("Wann eine Prüfung fällig ist", () => {
  it("Notlicht nach einem Jahr, Stromkasten nach zwei Jahren", () => {
    expect(faellig()).toEqual(["2027-03-10", "2027-03-10"]);
  });

  it("ohne bekannte Prüfung zum Vertragsbeginn, nie davor", () => {
    expect(faellig({ letztePruefungNotlicht: null, letztePruefungStromkasten: t("2020-05-01") })).toEqual([
      "2025-01-01",
      "2025-01-01",
    ]);
  });

  it("29. Februar wird zum 1. März", () => {
    expect(
      faellig({ letztePruefungNotlicht: t("2028-02-29"), letztePruefungStromkasten: t("2028-02-29") }),
    ).toEqual(["2029-03-01", "2030-03-01"]);
  });

  it("ab dem Enddatum ist nichts mehr fällig", () => {
    expect(faellig({ ende: t("2027-03-10") })).toEqual([null, null]);
    expect(faellig({ ende: t("2027-03-11") })).toEqual(["2027-03-10", "2027-03-10"]);
  });

  it("erinnert ab 28 Tagen vorher, also früher als die verlangten 14", () => {
    const pruefung = { faelligAm: t("2027-03-10") };
    expect(stehtAn(pruefung, t("2027-02-09"))).toBe(false);
    expect(stehtAn(pruefung, t("2027-02-10"))).toBe(true);
    expect(stehtAn(pruefung, t("2027-04-01"))).toBe(true);
  });

  it("offene Aufträge sperren nur ihre Prüfung, erledigte zählen als letzte", () => {
    const auftrag = {
      auftragNr: 7,
      prueftNotlicht: true,
      prueftStromkasten: false,
      einsaetze: [{ datum: t("2027-03-03") }, { datum: t("2027-03-04") }],
    };
    expect(
      ohneAuftrag(vertrag({ auftraege: [{ ...auftrag, status: "eingeplant" }] })).map((p) => p.art),
    ).toEqual(["stromkasten"]);
    expect(faellig({ auftraege: [{ ...auftrag, status: "erledigt" }] })).toEqual([
      "2028-03-04",
      "2027-03-10",
    ]);
  });
});

describe("Formular", () => {
  it("braucht mindestens eine Prüfung und eine Beschreibung", () => {
    expect(pruefauftragsdaten.parse({ notlicht: "on", beschreibung: "X" })).toEqual({
      arten: ["notlicht"],
      beschreibung: "X",
    });
    expect(pruefauftragsdaten.safeParse({ beschreibung: "X" }).error?.issues[0].path).toEqual(["pruefungen"]);
    expect(pruefauftragsdaten.safeParse({ notlicht: "on", beschreibung: " " }).success).toBe(false);
  });
  it("schlägt eine Beschreibung vor", () => {
    expect(pruefbeschreibung(["stromkasten", "notlicht"])).toBe(
      "Prüfung laut Wartungsvertrag: Notlicht und Stromkasten",
    );
  });
  it("Büro, Planung und Inhaber dürfen, Monteure nicht", () => {
    expect((["Inhaber", "Planung", "Buero", "Monteur"] as const).map((r) => darf(r, "auftraege"))).toEqual([
      true,
      true,
      true,
      false,
    ]);
  });
});

describe("Prüfauftrag (R8)", () => {
  const { db, aufraeumen } = neueTestdatenbank();
  afterAll(aufraeumen);
  const HEUTE = t("2027-02-10T09:00:00Z");
  const BEIDE = { arten: ["notlicht" as const, "stromkasten" as const], beschreibung: "Prüfen" };
  let vertragNr: number;
  let kundenNr: number;
  let meister: Person;
  const feld = (arbeit: Promise<unknown>) =>
    arbeit.then(
      () => null,
      (fehler) => (fehler instanceof Regelverstoss ? fehler.feld : String(fehler)),
    );

  beforeEach(async () => {
    await db.einsatz.deleteMany();
    await db.angebot.deleteMany();
    await db.auftrag.deleteMany();
    await db.wartungsvertrag.deleteMany();
    await db.kunde.deleteMany();
    await db.mitarbeiter.deleteMany();
    meister = await db.mitarbeiter.create({
      data: { name: "Mia", qualifikation: "Meister", rolle: "Monteur" },
    });
    kundenNr = (
      await db.kunde.create({
        data: { name: "Firma", adresse: "Weg 1", kundentyp: "Firma", kundeSeit: t("2020-01-01") },
      })
    ).kundenNr;
    vertragNr = (
      await db.wartungsvertrag.create({
        data: {
          kundenNr,
          jahrespauschale: 48_000,
          beginn: t("2025-01-01"),
          abrechnungAb: t("2025-01-01"),
          letztePruefungNotlicht: t("2026-03-10"),
          letztePruefungStromkasten: t("2025-03-10"),
        },
      })
    ).vertragNr;
  });

  async function erledigt() {
    const { auftragNr } = await legePruefauftragAn(db, vertragNr, BEIDE, HEUTE);
    const { einsatzId } = await db.einsatz.create({
      data: {
        auftragNr,
        datum: t("2027-03-03"),
        beginn: "08:00",
        stunden: 2,
        erfasstAm: HEUTE,
        mitarbeiterNr: meister.mitarbeiterNr,
      },
    });
    await db.auftrag.update({ where: { auftragNr }, data: { status: "eingeplant", protokoll: "In Ordnung" } });
    await erledigeAuftrag(db, einsatzId, meister);
    return { auftragNr, einsatzId };
  }

  it("die Erinnerung verschwindet mit dem Auftrag, ein zweiter geht nicht", async () => {
    expect(await faelligePruefungen(db, t("2027-02-09T09:00:00Z"))).toEqual([]);
    expect(await faelligePruefungen(db, HEUTE)).toMatchObject([
      { vertragNr, pruefungen: [{ art: "notlicht" }, { art: "stromkasten" }] },
    ]);
    expect(await legePruefauftragAn(db, vertragNr, BEIDE, HEUTE)).toMatchObject({
      auftragsart: "Wartung",
      status: "offen",
      kundenNr,
      vertragNr,
      eingegangenAm: t("2027-02-10"),
      faelligAm: t("2027-03-10"),
    });
    expect(await faelligePruefungen(db, HEUTE)).toEqual([]);
    expect(await feld(legePruefauftragAn(db, vertragNr, BEIDE, HEUTE))).toBe("pruefungen");
    expect(await db.auftrag.count()).toBe(1);
  });

  it("getrennte Prüfungen: an die andere wird weiter erinnert", async () => {
    await legePruefauftragAn(db, vertragNr, { ...BEIDE, arten: ["notlicht"] }, HEUTE);
    expect(await faelligePruefungen(db, HEUTE)).toMatchObject([{ pruefungen: [{ art: "stromkasten" }] }]);
    await legePruefauftragAn(db, vertragNr, { ...BEIDE, arten: ["stromkasten"] }, HEUTE);
    expect(await faelligePruefungen(db, HEUTE)).toEqual([]);
  });

  it("eine überfällige Prüfung ist sofort fällig", async () => {
    const spaet = t("2027-05-01T09:00:00Z");
    expect(await legePruefauftragAn(db, vertragNr, BEIDE, spaet)).toMatchObject({ faelligAm: t("2027-05-01") });
  });

  it("erledigt zählt ab dem Einsatztag, wieder geöffnet gilt das vorige Datum", async () => {
    const { auftragNr, einsatzId } = await erledigt();
    expect(await faelligePruefungen(db, t("2028-02-03T09:00:00Z"))).toEqual([]);
    expect(await faelligePruefungen(db, t("2028-02-04T09:00:00Z"))).toMatchObject([
      { pruefungen: [{ art: "notlicht", faelligAm: t("2028-03-03") }] },
    ]);
    await oeffneAuftragWieder(db, auftragNr);
    const stand = async () =>
      pruefstand(
        (await db.wartungsvertrag.findUniqueOrThrow({
          where: { vertragNr },
          include: { auftraege: { include: { einsaetze: true } } },
        })),
      )[0];
    expect(await stand()).toMatchObject({ zuletzt: t("2026-03-10"), auftragNr });
    await erledigeAuftrag(db, einsatzId, meister);
    expect(await stand()).toMatchObject({ zuletzt: t("2027-03-03"), auftragNr: null });
  });

  it("R5: keine eigene Rechnung", async () => {
    const { auftragNr } = await erledigt();
    await expect(erstelleRechnung(db, auftragNr, 0)).rejects.toThrow(/Jahrespauschale/);
    expect(await db.rechnung.count()).toBe(0);
  });

  it("BR4 gilt nicht: gleich einplanbar, ein Angebot wird abgelehnt", async () => {
    const { auftragNr } = await legePruefauftragAn(db, vertragNr, BEIDE, HEUTE);
    expect(pruefeFreigabe((await findeAuftrag(db, auftragNr))!)).toBe("frei");
    expect(await feld(speichereAngebot(db, auftragNr, 200_000))).toBe("betrag");
  });

  it("beim Bearbeiten bleiben Kunde, Art und Kosten, wie der Vertrag sie vorgibt", async () => {
    const { auftragNr } = await legePruefauftragAn(db, vertragNr, BEIDE, HEUTE);
    const auftrag = {
      auftragsart: "Reparatur" as const,
      beschreibung: "Neu",
      eingegangenAm: t("2027-02-10"),
      faelligAm: null,
      geschaetzteKosten: null,
    };
    const { kundenNr: anderer } = await db.kunde.create({
      data: { name: "B", adresse: "C", kundentyp: "Firma", kundeSeit: t("2020-01-01") },
    });
    const aendern = (nr: number) =>
      aendereAuftrag(db, auftragNr, { auftrag, kunde: { kundeModus: "bestehend", kundenNr: nr } });
    expect(await feld(aendern(anderer))).toBe("kundenNr");
    await aendern(kundenNr);
    expect(await findeAuftrag(db, auftragNr)).toMatchObject({
      beschreibung: "Neu",
      auftragsart: "Wartung",
      geschaetzteKosten: 0,
      kundenNr,
    });
  });

  it("Monteure sehen nichts von der Pauschale", async () => {
    const { einsatzId } = await erledigt();
    expect(JSON.stringify(await ladeErfassung(db, einsatzId, meister))).not.toMatch(/pauschale|48000/i);
  });
});
