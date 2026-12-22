import { afterAll, beforeEach, describe, expect, it } from "vitest";
import {
  istFaellig,
  naechsterSchritt,
  statusAus,
  type Zahlungsstand,
} from "@/lib/mahnregel";
import { darf } from "@/lib/rechte";
import { plusTage } from "@/lib/woche";
import {
  halteSchrittFest,
  markiereBezahlt,
  nimmZurueck,
  sucheRechnungen,
  zahlungsdaten,
} from "@/lib/zahlungen";
import { neueTestdatenbank } from "./testdatenbank";

const DATUM = new Date("2026-03-02");
const nach = (tage: number) => plusTage(DATUM, tage);
const stand = (teil: Partial<Zahlungsstand> = {}): Zahlungsstand => ({
  rechnungsdatum: DATUM,
  mahnung1Am: null,
  mahnung2Am: null,
  anwaltAm: null,
  bezahltAm: null,
  ...teil,
});
const EINE = { mahnung1Am: nach(21) };
const ZWEI = { ...EINE, mahnung2Am: nach(35) };

describe("BR5 Fristen ab Rechnungsdatum", () => {
  it.each([
    ["1. Mahnung", {}, "Mahnung1", 21],
    ["2. Mahnung", EINE, "Mahnung2", 35],
    ["Anwalt", ZWEI, "Anwalt", 49],
  ] as const)("%s", (_name, bisher, schritt, tage) => {
    expect(naechsterSchritt(stand(bisher))).toEqual({ schritt, faelligAb: nach(tage) });
    expect(istFaellig(stand(bisher), nach(tage - 1))).toBe(false);
    expect(istFaellig(stand(bisher), nach(tage))).toBe(true);
  });

  it("überspringt keine Stufe, auch wenn schon 60 Tage vorbei sind", () => {
    expect(naechsterSchritt(stand())?.schritt).toBe("Mahnung1");
  });

  it("lässt nach einer späten Mahnung 14 Tage Zeit", () => {
    expect(naechsterSchritt(stand({ mahnung1Am: nach(60) }))).toEqual({
      schritt: "Mahnung2",
      faelligAb: nach(74),
    });
    expect(
      naechsterSchritt(stand({ mahnung1Am: nach(30), mahnung2Am: nach(44) })),
    ).toEqual({ schritt: "Anwalt", faelligAb: nach(58) });
  });

  it("ist zu Ende, wenn bezahlt ist oder der Anwalt übernommen hat", () => {
    expect(naechsterSchritt(stand({ bezahltAm: nach(5) }))).toBeNull();
    expect(naechsterSchritt(stand({ ...ZWEI, anwaltAm: nach(49) }))).toBeNull();
    expect(istFaellig(stand({ bezahltAm: nach(30) }), nach(90))).toBe(false);
  });

  it("der Status folgt aus den Schritten", () => {
    expect(statusAus(stand())).toBe("offen");
    expect(statusAus(stand(EINE))).toBe("Mahnung1");
    expect(statusAus(stand(ZWEI))).toBe("Mahnung2");
    expect(statusAus(stand({ ...ZWEI, anwaltAm: nach(49) }))).toBe("Anwalt");
    expect(statusAus(stand({ ...ZWEI, bezahltAm: nach(40) }))).toBe("bezahlt");
  });
});

it("mahnen und Zahlungen abhaken dürfen nur Inhaber und Büro, Monteure sehen nichts", () => {
  expect(darf("Inhaber", "abrechnen")).toBe(true);
  expect(darf("Buero", "abrechnen")).toBe(true);
  expect(darf("Planung", "abrechnen")).toBe(false);
  expect(darf("Planung", "auftraege")).toBe(true);
  expect(darf("Monteur", "auftraege")).toBe(false);
});

it("eine Zahlung braucht ein gültiges Datum", () => {
  expect(zahlungsdaten.safeParse({ bezahltAm: "" }).success).toBe(false);
  expect(zahlungsdaten.safeParse({ bezahltAm: "2026-02-30" }).success).toBe(false);
  expect(zahlungsdaten.safeParse({ bezahltAm: "2026-03-05" }).success).toBe(true);
});

describe("Zahlungsstand speichern", () => {
  const { db, aufraeumen } = neueTestdatenbank();
  afterAll(aufraeumen);
  let nr: number;
  const lies = () => db.rechnung.findUniqueOrThrow({ where: { rechnungsNr: nr } });
  const rechnungFuer = async (name: string) =>
    (
      await db.auftrag.create({
        data: {
          auftragsart: "Reparatur",
          beschreibung: "Licht",
          eingegangenAm: DATUM,
          geschaetzteKosten: 10_000,
          status: "abgerechnet",
          kunde: { create: { name, adresse: "Weg 1", kundentyp: "Privat", kundeSeit: DATUM } },
          rechnung: {
            create: {
              rechnungsdatum: DATUM,
              faelligAm: nach(14),
              betrag: 10_000,
              kundenname: name,
              kundenadresse: "Weg 1",
            },
          },
        },
        include: { rechnung: true },
      })
    ).rechnung!.rechnungsNr;

  beforeEach(async () => {
    await db.rechnung.deleteMany();
    await db.auftrag.deleteMany();
    await db.kunde.deleteMany();
    nr = await rechnungFuer("Öztürk");
  });

  it("neue Rechnungen sind offen", async () => {
    expect(await lies()).toMatchObject({ status: "offen", mahnung1Am: null, bezahltAm: null });
  });

  it("geht alle Stufen der Reihe nach durch", async () => {
    await halteSchrittFest(db, nr, "Mahnung1", nach(21));
    expect(await lies()).toMatchObject({ status: "Mahnung1", mahnung1Am: nach(21) });
    await halteSchrittFest(db, nr, "Mahnung2", nach(35));
    expect(await lies()).toMatchObject({ status: "Mahnung2", mahnung2Am: nach(35) });
    await halteSchrittFest(db, nr, "Anwalt", nach(49));
    expect(await lies()).toMatchObject({ status: "Anwalt", anwaltAm: nach(49) });
  });

  it("lehnt zu frühe, übersprungene und doppelte Schritte ab", async () => {
    await expect(halteSchrittFest(db, nr, "Mahnung1", nach(20))).rejects.toThrow(/23\.03\.2026/);
    await expect(halteSchrittFest(db, nr, "Mahnung2", nach(60))).rejects.toThrow(/geändert/);
    await halteSchrittFest(db, nr, "Mahnung1", nach(21));
    await expect(halteSchrittFest(db, nr, "Mahnung1", nach(21))).rejects.toThrow(/geändert/);
    expect((await lies()).status).toBe("Mahnung1");
  });

  it("zählt den Tag in Deutschland, nicht in UTC", async () => {
    // 22.03. um 23:30 UTC ist in Berlin schon der 23.03.
    await halteSchrittFest(db, nr, "Mahnung1", new Date("2026-03-22T23:30:00Z"));
    expect((await lies()).mahnung1Am).toEqual(nach(21));
  });

  it("bezahlt beendet das Mahnen", async () => {
    await halteSchrittFest(db, nr, "Mahnung1", nach(21));
    await markiereBezahlt(db, nr, nach(24), nach(25));
    expect(await lies()).toMatchObject({ status: "bezahlt", bezahltAm: nach(24) });
    await expect(halteSchrittFest(db, nr, "Mahnung2", nach(60))).rejects.toThrow(/geändert/);
    await expect(markiereBezahlt(db, nr, nach(24), nach(25))).rejects.toThrow(/geändert/);
  });

  it("nimmt nur ein Zahlungsdatum zwischen Rechnung und heute", async () => {
    await expect(markiereBezahlt(db, nr, nach(-1), nach(5))).rejects.toThrow(/02\.03\.2026/);
    await expect(markiereBezahlt(db, nr, nach(6), nach(5))).rejects.toThrow(/Zukunft/);
    await markiereBezahlt(db, nr, DATUM, nach(5));
    expect((await lies()).status).toBe("bezahlt");
  });

  it("nimmt immer nur den letzten Schritt zurück", async () => {
    await halteSchrittFest(db, nr, "Mahnung1", nach(21));
    await markiereBezahlt(db, nr, nach(24), nach(25));
    await nimmZurueck(db, nr, "bezahlt");
    expect(await lies()).toMatchObject({ status: "Mahnung1", bezahltAm: null });
    await expect(nimmZurueck(db, nr, "bezahlt")).rejects.toThrow(/geändert/);
    await nimmZurueck(db, nr, "Mahnung1");
    expect(await lies()).toMatchObject({ status: "offen", mahnung1Am: null });
    await expect(nimmZurueck(db, nr, "offen")).rejects.toThrow(/nichts zurückzunehmen/);
  });

  it("Liste filtert nach Status und sucht nach Kunde und Nummer", async () => {
    const zweite = await rechnungFuer("Bäckerei");
    await markiereBezahlt(db, nr, nach(3), nach(3));
    const nummern = async (...filter: Parameters<typeof sucheRechnungen> extends [unknown, ...infer R] ? R : never) =>
      (await sucheRechnungen(db, ...filter)).map((r) => r.rechnungsNr);
    expect(await nummern()).toEqual([zweite, nr]);
    expect(await nummern({ status: "unbezahlt" })).toEqual([zweite]);
    expect(await nummern({ status: "bezahlt" })).toEqual([nr]);
    expect(await nummern({ suche: "öztürk" })).toEqual([nr]);
    expect(await nummern({ suche: `R-${String(zweite).padStart(4, "0")}` })).toEqual([zweite]);
    expect(await nummern({ suche: "öztürk", status: "unbezahlt" })).toEqual([]);
  });
});
