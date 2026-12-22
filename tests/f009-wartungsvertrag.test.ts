import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { Regelverstoss } from "@/lib/eingabe";
import { aendereKunde } from "@/lib/kunden";
import { findeRechnung, herkunft } from "@/lib/rechnungen";
import {
  aendereVertrag,
  faelligeVertraege,
  findeVertrag,
  legeVertragAn,
  rechneVertragAb,
  vertragsdaten,
  type VertragEingabe,
} from "@/lib/vertraege";
import {
  ersteAbrechnung,
  letzterTag,
  naechsteAbrechnung,
  offeneJahre,
  vertragsstand,
} from "@/lib/vertragsregel";
import { halteSchrittFest, sucheRechnungen } from "@/lib/zahlungen";
import { neueTestdatenbank } from "./testdatenbank";

const t = (text: string) => new Date(text);
const texte = (tage: Date[]) => tage.map((tag) => tag.toISOString().slice(0, 10));
const zeit = (beginn: string, ende: string | null = null, ab = beginn) => ({
  beginn: t(beginn),
  ende: ende ? t(ende) : null,
  abrechnungAb: t(ab),
});

describe("R9 Vertragsjahre", () => {
  const vertrag = zeit("2027-03-01");

  it("die Rechnung wird am ersten Tag des Vertragsjahrs fällig, nicht vorher", () => {
    expect(offeneJahre(vertrag, [], t("2027-02-28"))).toEqual([]);
    expect(texte(offeneJahre(vertrag, [], t("2027-03-01")))).toEqual(["2027-03-01"]);
    const erstes = [t("2027-03-01")];
    expect(offeneJahre(vertrag, erstes, t("2028-02-29"))).toEqual([]);
    expect(texte(offeneJahre(vertrag, erstes, t("2028-03-01")))).toEqual(["2028-03-01"]);
  });

  it("holt vergessene Jahre nach, das älteste zuerst", () => {
    expect(texte(offeneJahre(vertrag, [], t("2029-05-01")))).toEqual([
      "2027-03-01",
      "2028-03-01",
      "2029-03-01",
    ]);
  });

  it("nennt den letzten Tag des Vertragsjahrs", () => {
    expect(letzterTag(t("2027-03-01"), t("2027-03-01"))).toEqual(t("2028-02-29"));
    expect(letzterTag(t("2027-01-01"), t("2028-01-01"))).toEqual(t("2028-12-31"));
  });

  it("Beginn am 29. Februar: jedes Jahr eine Rechnung, ohne Lücke", () => {
    const schalt = zeit("2028-02-29");
    expect(texte(offeneJahre(schalt, [], t("2032-12-31")))).toEqual([
      "2028-02-29",
      "2029-03-01",
      "2030-03-01",
      "2031-03-01",
      "2032-02-29",
    ]);
    expect(offeneJahre(schalt, [t("2028-02-29")], t("2029-02-28"))).toEqual([]);
    expect(letzterTag(schalt.beginn, t("2028-02-29"))).toEqual(t("2029-02-28"));
    expect(letzterTag(schalt.beginn, t("2031-03-01"))).toEqual(t("2032-02-28"));
  });

  it("nach dem Ende beginnt kein neues Jahr, ein begonnenes zählt voll", () => {
    const amJahrestag = zeit("2027-03-01", "2028-03-01");
    expect(texte(offeneJahre(amJahrestag, [], t("2030-01-01")))).toEqual(["2027-03-01"]);
    const danach = zeit("2027-03-01", "2028-03-02");
    expect(texte(offeneJahre(danach, [], t("2030-01-01")))).toEqual([
      "2027-03-01",
      "2028-03-01",
    ]);
  });

  it("alte Verträge: frühere Jahre gelten als abgerechnet, das laufende je nach Angabe", () => {
    const heute = t("2026-12-22");
    expect(ersteAbrechnung(t("2020-05-01"), false, heute)).toEqual(t("2026-05-01"));
    expect(ersteAbrechnung(t("2020-05-01"), true, heute)).toEqual(t("2027-05-01"));
    expect(ersteAbrechnung(t("2027-03-01"), false, heute)).toEqual(t("2027-03-01"));
    expect(texte(offeneJahre(zeit("2020-05-01", null, "2026-05-01"), [], heute))).toEqual([
      "2026-05-01",
    ]);
    expect(offeneJahre(zeit("2020-05-01", null, "2027-05-01"), [], heute)).toEqual([]);
  });

  it("kennt die nächste Rechnung", () => {
    const heute = t("2026-12-22");
    expect(naechsteAbrechnung(vertrag, [], heute)).toEqual(t("2027-03-01"));
    expect(naechsteAbrechnung(zeit("2026-01-01"), [], heute)).toEqual(t("2026-01-01"));
    expect(naechsteAbrechnung(zeit("2026-01-01"), [t("2026-01-01")], heute)).toEqual(
      t("2027-01-01"),
    );
    expect(naechsteAbrechnung(zeit("2020-05-01", null, "2027-05-01"), [], heute)).toEqual(
      t("2027-05-01"),
    );
    expect(
      naechsteAbrechnung(zeit("2026-01-01", "2027-01-01"), [t("2026-01-01")], heute),
    ).toBeNull();
  });

  it("kennt den Stand des Vertrags", () => {
    const befristet = zeit("2027-03-01", "2028-03-01");
    expect(vertragsstand(befristet, t("2027-02-28"))).toBe("beginnt noch");
    expect(vertragsstand(befristet, t("2027-03-01"))).toBe("läuft");
    expect(vertragsstand(befristet, t("2028-02-29"))).toBe("läuft");
    expect(vertragsstand(befristet, t("2028-03-01"))).toBe("beendet");
  });
});

describe("Eingaben", () => {
  const roh = {
    jahrespauschale: "480,50",
    beginn: "2027-03-01",
    ende: "",
    letztePruefungNotlicht: "",
    letztePruefungStromkasten: "2026-01-05",
  };
  it("liest Betrag und freiwillige Tage", () => {
    expect(vertragsdaten.parse(roh)).toEqual({
      jahrespauschale: 48_050,
      beginn: t("2027-03-01"),
      ende: null,
      letztePruefungNotlicht: null,
      letztePruefungStromkasten: t("2026-01-05"),
    });
  });
  it.each([
    ["jahrespauschale", "0"],
    ["jahrespauschale", ""],
    ["beginn", ""],
    ["beginn", "0026-03-01"],
    ["ende", "2027-02-30"],
  ])("lehnt %s „%s“ ab", (feld, wert) => {
    const { error } = vertragsdaten.safeParse({ ...roh, [feld]: wert });
    expect(error?.issues[0].path).toEqual([feld]);
  });
});

describe("Verträge speichern und abrechnen", () => {
  const { db, aufraeumen } = neueTestdatenbank();
  afterAll(aufraeumen);
  const HEUTE = t("2027-03-01T09:00:00Z");
  const daten = (teil: Partial<VertragEingabe> = {}): VertragEingabe => ({
    jahrespauschale: 48_000,
    beginn: t("2027-03-01"),
    ende: null,
    letztePruefungNotlicht: null,
    letztePruefungStromkasten: null,
    ...teil,
  });
  const neuerKunde = async (kundentyp: "Firma" | "Privat") =>
    (
      await db.kunde.create({
        data: { name: "Bäckerei", adresse: "Weg 1", kundentyp, kundeSeit: t("2020-01-01") },
      })
    ).kundenNr;
  let firma: number;
  const feld = (arbeit: Promise<unknown>) =>
    arbeit.then(
      () => null,
      (fehler) => (fehler instanceof Regelverstoss ? fehler.feld : String(fehler)),
    );
  const ERSTES = { jahr: t("2027-03-01"), betrag: 48_000 };

  beforeEach(async () => {
    await db.rechnungsposition.deleteMany();
    await db.rechnung.deleteMany();
    await db.wartungsvertrag.deleteMany();
    await db.kunde.deleteMany();
    firma = await neuerKunde("Firma");
  });

  it("R7: nur Firmenkunden, dafür mehrere je Kunde", async () => {
    expect(await feld(legeVertragAn(db, await neuerKunde("Privat"), daten(), HEUTE))).toBe("kunde");
    await legeVertragAn(db, firma, daten(), HEUTE);
    await legeVertragAn(db, firma, daten(), HEUTE);
    expect(await db.wartungsvertrag.count({ where: { kundenNr: firma } })).toBe(2);
  });

  it("R7: ein Kunde mit Vertrag bleibt Firma", async () => {
    const kunde = { name: "Neu", adresse: "Weg 2", stammkunde: false, kundeSeit: t("2020-01-01") };
    await legeVertragAn(db, firma, daten(), HEUTE);
    expect(await feld(aendereKunde(db, firma, { ...kunde, kundentyp: "Privat" }))).toBe("kundentyp");
    await aendereKunde(db, firma, { ...kunde, kundentyp: "Firma" });
    const ohne = await neuerKunde("Firma");
    await aendereKunde(db, ohne, { ...kunde, kundentyp: "Privat" });
  });

  it("prüft Ende, Prüftage und die Frage zum laufenden Jahr", async () => {
    const versuch = (teil: Partial<VertragEingabe>) =>
      feld(legeVertragAn(db, firma, daten(teil), HEUTE));
    expect(await versuch({ ende: t("2027-03-01") })).toBe("ende");
    expect(await versuch({ letztePruefungNotlicht: t("2027-03-02") })).toBe("letztePruefungNotlicht");
    expect(await versuch({ beginn: t("2027-02-28") })).toBe("laufendesBezahlt");
    expect(await versuch({ beginn: t("2027-02-28"), laufendesBezahlt: "ja" })).toBeNull();
  });

  it("erstellt eine Rechnung über die Pauschale, genau eine je Vertragsjahr", async () => {
    const { vertragNr } = await legeVertragAn(db, firma, daten(), HEUTE);
    expect(await faelligeVertraege(db, t("2027-02-28T12:00:00Z"))).toEqual([]);
    expect(await faelligeVertraege(db, HEUTE)).toMatchObject([{ vertragNr, seit: ERSTES.jahr }]);

    const { rechnungsNr } = await rechneVertragAb(db, vertragNr, ERSTES, HEUTE);
    const rechnung = (await findeRechnung(db, { rechnungsNr }))!;
    expect(rechnung).toMatchObject({
      auftragNr: null,
      vertragNr,
      vertragsjahr: ERSTES.jahr,
      rechnungsdatum: t("2027-03-01"),
      faelligAm: t("2027-03-15"),
      betrag: 48_000,
      status: "offen",
      kundenname: "Bäckerei",
    });
    expect(rechnung.positionen).toMatchObject([
      { art: "Pauschale", bezeichnung: "Wartungspauschale 01.03.2027 bis 29.02.2028", betrag: 48_000 },
    ]);
    expect(herkunft(rechnung).ziel).toBe(`/vertraege/${vertragNr}`);

    expect(await faelligeVertraege(db, HEUTE)).toEqual([]);
    expect(await feld(rechneVertragAb(db, vertragNr, ERSTES, HEUTE))).toBe("rechnung");
    expect(await db.rechnung.count()).toBe(1);
  });

  it("neue Pauschale: gilt für künftige Rechnungen, alte Vorschau wird abgelehnt", async () => {
    const { vertragNr } = await legeVertragAn(db, firma, daten(), HEUTE);
    const { rechnungsNr } = await rechneVertragAb(db, vertragNr, ERSTES, HEUTE);
    await aendereVertrag(db, vertragNr, daten({ jahrespauschale: 52_000 }), HEUTE);
    expect(await findeRechnung(db, { rechnungsNr })).toMatchObject({ betrag: 48_000 });

    const spaeter = t("2028-03-01T09:00:00Z");
    const jahr = t("2028-03-01");
    expect(await feld(rechneVertragAb(db, vertragNr, { jahr, betrag: 48_000 }, spaeter))).toBe("rechnung");
    expect(await rechneVertragAb(db, vertragNr, { jahr, betrag: 52_000 }, spaeter)).toMatchObject({
      betrag: 52_000,
    });
  });

  it("der Beginn steht nach der ersten Rechnung fest", async () => {
    const { vertragNr } = await legeVertragAn(db, firma, daten(), HEUTE);
    await aendereVertrag(db, vertragNr, daten({ beginn: t("2027-04-01") }), HEUTE);
    expect(await findeVertrag(db, vertragNr)).toMatchObject({ abrechnungAb: t("2027-04-01") });
    await aendereVertrag(db, vertragNr, daten(), HEUTE);
    await rechneVertragAb(db, vertragNr, ERSTES, HEUTE);
    expect(await feld(aendereVertrag(db, vertragNr, daten({ beginn: t("2027-04-01") }), HEUTE))).toBe("beginn");
    await aendereVertrag(db, vertragNr, daten({ ende: t("2028-03-01") }), HEUTE);
    expect(await faelligeVertraege(db, t("2029-01-01T09:00:00Z"))).toEqual([]);
  });

  it("Bearbeiten verliert keine vergessenen Jahre, die Angabe lässt sich aber korrigieren", async () => {
    const { vertragNr } = await legeVertragAn(db, firma, daten(), HEUTE);
    const spaeter = t("2028-06-01T09:00:00Z");
    const ab = async () => (await findeVertrag(db, vertragNr))!.abrechnungAb;
    await aendereVertrag(db, vertragNr, daten({ laufendesBezahlt: "nein" }), spaeter);
    expect(await ab()).toEqual(t("2027-03-01"));
    await aendereVertrag(db, vertragNr, daten({ laufendesBezahlt: "ja" }), spaeter);
    expect(await ab()).toEqual(t("2029-03-01"));
    await aendereVertrag(db, vertragNr, daten({ laufendesBezahlt: "nein" }), spaeter);
    expect(await ab()).toEqual(t("2028-03-01"));
  });

  it("BR5 gilt auch hier, und die Liste findet die Rechnung über die Vertragsnummer", async () => {
    const { vertragNr } = await legeVertragAn(db, firma, daten(), HEUTE);
    const { rechnungsNr } = await rechneVertragAb(db, vertragNr, ERSTES, HEUTE);
    expect(await feld(halteSchrittFest(db, rechnungsNr, "Mahnung1", t("2027-03-21T09:00:00Z")))).toBe("rechnung");
    await halteSchrittFest(db, rechnungsNr, "Mahnung1", t("2027-03-22T09:00:00Z"));
    const suche = `V-${String(vertragNr).padStart(4, "0")}`;
    expect(await sucheRechnungen(db, { suche })).toMatchObject([{ rechnungsNr, status: "Mahnung1" }]);
  });
});
