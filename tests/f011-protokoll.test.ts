import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { speichereAngebot } from "@/lib/angebote";
import { pruefeFreigabe } from "@/lib/angebotsregel";
import { findeAuftrag } from "@/lib/auftraege";
import { KeinRecht, Regelverstoss } from "@/lib/eingabe";
import { erledigeAuftrag, ladeErfassung, oeffneAuftragWieder, type Person } from "@/lib/erfassung";
import {
  defektdaten,
  letzteProtokolle,
  meldeDefekt,
  protokolldaten,
  speichereProtokoll,
} from "@/lib/protokoll";
import { istPruefauftrag, pruefumfang } from "@/lib/pruefregel";
import { faelligePruefungen } from "@/lib/pruefungen";
import { erstelleRechnung } from "@/lib/rechnungen";
import { neueTestdatenbank } from "./testdatenbank";

const t = (text: string) => new Date(text);

describe("Formulare", () => {
  it("Protokoll und Defekt brauchen einen Text", () => {
    expect(protokolldaten.safeParse({ protokoll: "  " }).success).toBe(false);
    expect(defektdaten.safeParse({}).success).toBe(false);
  });
  it("vereinheitlicht Zeilenumbrüche, damit der Vergleich mit dem alten Stand stimmt", () => {
    expect(protokolldaten.parse({ protokoll: " a\r\nb " }).protokoll).toBe("a\nb");
  });
  it("nennt den Umfang", () => {
    expect(pruefumfang({ prueftNotlicht: true, prueftStromkasten: true })).toBe("Notlicht und Stromkasten");
    expect(pruefumfang({ prueftNotlicht: false, prueftStromkasten: true })).toBe("Stromkasten");
  });
});

describe("Prüfung protokollieren (R8)", () => {
  const { db, aufraeumen } = neueTestdatenbank();
  afterAll(aufraeumen);
  const TAG = t("2027-03-03T12:00:00Z");
  let vertragNr: number;
  let kundenNr: number;
  let meister: Person;
  let lehrling: Person;
  const feld = (arbeit: Promise<unknown>) =>
    arbeit.then(
      () => null,
      (fehler) => (fehler instanceof Regelverstoss ? fehler.feld : String(fehler)),
    );

  beforeEach(async () => {
    await db.rechnung.deleteMany();
    await db.einsatz.deleteMany();
    await db.angebot.deleteMany();
    await db.auftrag.deleteMany({ where: { ausPruefungNr: { not: null } } });
    await db.auftrag.deleteMany();
    await db.wartungsvertrag.deleteMany();
    await db.kunde.deleteMany();
    await db.mitarbeiter.deleteMany();
    const person = (name: string, qualifikation: "Meister" | "Lehrling") =>
      db.mitarbeiter.create({ data: { name, qualifikation, rolle: "Monteur" } });
    meister = await person("Mia", "Meister");
    lehrling = await person("Leo", "Lehrling");
    ({ kundenNr } = await db.kunde.create({
      data: { name: "Firma", adresse: "Weg 1", kundentyp: "Firma", kundeSeit: t("2020-01-01") },
    }));
    ({ vertragNr } = await db.wartungsvertrag.create({
      data: {
        kundenNr,
        jahrespauschale: 48_000,
        beginn: t("2025-01-01"),
        abrechnungAb: t("2025-01-01"),
        letztePruefungNotlicht: t("2026-03-10"),
        letztePruefungStromkasten: t("2025-03-10"),
      },
    }));
  });

  async function pruefung(
    datum = "2027-03-03",
    teil: { prueftNotlicht?: boolean; prueftStromkasten?: boolean; vertragNr?: number } = {},
  ) {
    const { auftragNr } = await db.auftrag.create({
      data: {
        auftragsart: "Wartung",
        beschreibung: "Prüfen",
        eingegangenAm: t("2025-01-01"),
        geschaetzteKosten: 0,
        status: "eingeplant",
        kundenNr,
        vertragNr,
        prueftNotlicht: true,
        prueftStromkasten: true,
        ...teil,
      },
    });
    const { einsatzId } = await db.einsatz.create({
      data: {
        auftragNr,
        datum: t(datum),
        beginn: "08:00",
        stunden: 2,
        erfasstAm: TAG,
        mitarbeiterNr: meister.mitarbeiterNr,
      },
    });
    return { auftragNr, einsatzId };
  }
  const schreibe = (einsatzId: number, protokoll: string, bisher = "", person = meister) =>
    speichereProtokoll(db, einsatzId, person, { protokoll, bisher }, TAG);

  it("ohne Protokoll kein Abschluss, mit Protokoll schon", async () => {
    const { auftragNr, einsatzId } = await pruefung();
    await expect(erledigeAuftrag(db, einsatzId, meister)).rejects.toThrow(/Protokoll/);
    await schreibe(einsatzId, "Alles in Ordnung");
    await erledigeAuftrag(db, einsatzId, meister);
    expect(await findeAuftrag(db, auftragNr)).toMatchObject({
      status: "erledigt",
      protokoll: "Alles in Ordnung",
    });
  });

  it("andere Aufträge brauchen kein Protokoll und bekommen keins", async () => {
    const { einsatzId } = await pruefung(undefined, { prueftNotlicht: false, prueftStromkasten: false });
    expect(await feld(schreibe(einsatzId, "X"))).toBe("auftrag");
    expect(await feld(meldeDefekt(db, einsatzId, meister, "X", TAG))).toBe("auftrag");
    await erledigeAuftrag(db, einsatzId, meister);
  });

  it("überschreibt nichts, was jemand anderes inzwischen eingetragen hat", async () => {
    const { auftragNr, einsatzId } = await pruefung();
    await schreibe(einsatzId, "Erster");
    expect(await feld(schreibe(einsatzId, "Zweiter"))).toBe("protokoll");
    expect((await findeAuftrag(db, auftragNr))?.protokoll).toBe("Erster");
    expect(await feld(schreibe(einsatzId, "Erster und zweiter", "Erster"))).toBeNull();
  });

  it("erst ab dem Einsatztag, nach dem Abschluss erst wieder nach dem Öffnen", async () => {
    const { auftragNr, einsatzId } = await pruefung();
    const vorher = t("2027-03-02T12:00:00Z");
    expect(
      await feld(speichereProtokoll(db, einsatzId, meister, { protokoll: "X", bisher: "" }, vorher)),
    ).toBe("auftrag");
    await schreibe(einsatzId, "Eins");
    await erledigeAuftrag(db, einsatzId, meister);
    expect(await feld(schreibe(einsatzId, "Zwei", "Eins"))).toBe("auftrag");
    expect(await feld(meldeDefekt(db, einsatzId, meister, "X", TAG))).toBe("auftrag");
    await oeffneAuftragWieder(db, auftragNr);
    expect(await feld(schreibe(einsatzId, "Zwei", "Eins"))).toBeNull();
  });

  it("nur wer eingeplant ist, auch Lehrlinge, dazu Planung und Inhaber", async () => {
    const { auftragNr, einsatzId } = await pruefung();
    await expect(schreibe(einsatzId, "X", "", lehrling)).rejects.toThrow(KeinRecht);
    await expect(meldeDefekt(db, einsatzId, lehrling, "X", TAG)).rejects.toThrow(KeinRecht);
    const eigener = await db.einsatz.create({
      data: {
        auftragNr,
        datum: t("2027-03-03"),
        beginn: "08:00",
        stunden: 2,
        mitarbeiterNr: lehrling.mitarbeiterNr,
      },
    });
    expect(await feld(schreibe(eigener.einsatzId, "Von Leo", "", lehrling))).toBeNull();
    const fremd = (rolle: Person["rolle"]): Person => ({ mitarbeiterNr: 0, rolle, qualifikation: null });
    expect(await feld(schreibe(einsatzId, "Planung", "Von Leo", fremd("Planung")))).toBeNull();
    expect(await feld(schreibe(einsatzId, "Chef", "Planung", fremd("Inhaber")))).toBeNull();
    await expect(schreibe(einsatzId, "X", "Chef", fremd("Buero"))).rejects.toThrow(KeinRecht);
  });

  it("jeder Defekt wird ein eigener offener Reparaturauftrag beim selben Kunden", async () => {
    const { auftragNr, einsatzId } = await pruefung();
    await meldeDefekt(db, einsatzId, meister, "Lampe im Flur", TAG);
    await meldeDefekt(db, einsatzId, meister, "FI löst nicht aus", TAG);
    const { reparaturen } = (await findeAuftrag(db, auftragNr))!;
    expect(reparaturen.map((r) => r.beschreibung)).toEqual(["Lampe im Flur", "FI löst nicht aus"]);
    const reparatur = (await findeAuftrag(db, reparaturen[0].auftragNr))!;
    expect(reparatur).toMatchObject({
      auftragsart: "Reparatur",
      status: "offen",
      kundenNr,
      vertragNr,
      ausPruefungNr: auftragNr,
      geschaetzteKosten: null,
      eingegangenAm: t("2027-03-03"),
    });
    expect(istPruefauftrag(reparatur)).toBe(false);
  });

  it("Reparaturen zählen nicht als Prüfung", async () => {
    const { auftragNr, einsatzId } = await pruefung();
    await meldeDefekt(db, einsatzId, meister, "Lampe", TAG);
    await db.auftrag.update({ where: { auftragNr }, data: { prueftStromkasten: false } });
    expect(await faelligePruefungen(db, TAG)).toMatchObject([{ pruefungen: [{ art: "stromkasten" }] }]);
  });

  it("BR4 und R5: Reparaturen brauchen über 1.500 € ein Angebot und werden extra abgerechnet", async () => {
    const { einsatzId } = await pruefung();
    await meldeDefekt(db, einsatzId, meister, "Verteiler tauschen", TAG);
    const { auftragNr } = await db.auftrag.findFirstOrThrow({ where: { auftragsart: "Reparatur" } });
    await db.auftrag.update({ where: { auftragNr }, data: { geschaetzteKosten: 200_000 } });
    expect(pruefeFreigabe((await findeAuftrag(db, auftragNr))!)).not.toBe("frei");
    expect(await feld(speichereAngebot(db, auftragNr, 200_000))).toBeNull();
    // Abgelehnt wird hier nur, weil noch nichts erledigt ist, nicht wegen der Pauschale.
    await expect(erstelleRechnung(db, auftragNr, 0)).rejects.not.toThrow(/Jahrespauschale/);
  });

  it("zeigt je Prüfung das letzte Protokoll, ein gemeinsames nur einmal", async () => {
    const fertig = async (
      datum: string,
      text: string,
      teil?: Parameters<typeof pruefung>[1],
      defekt?: string,
    ) => {
      const { einsatzId } = await pruefung(datum, teil);
      await schreibe(einsatzId, text);
      if (defekt) await meldeDefekt(db, einsatzId, meister, defekt, TAG);
      await erledigeAuftrag(db, einsatzId, meister);
    };
    const neu = await pruefung();
    expect(await letzteProtokolle(db, neu.auftragNr)).toEqual([]);
    await fertig("2025-03-10", "Beide 2025", undefined, "Lampe");
    expect(await letzteProtokolle(db, neu.auftragNr)).toEqual([
      {
        umfang: "Notlicht und Stromkasten",
        datum: t("2025-03-10"),
        protokoll: "Beide 2025",
        defekte: ["Lampe"],
      },
    ]);
    await fertig("2026-03-10", "Notlicht 2026", { prueftStromkasten: false });
    expect(
      (await letzteProtokolle(db, neu.auftragNr)).map(({ umfang, protokoll }) => [umfang, protokoll]),
    ).toEqual([
      ["Notlicht", "Notlicht 2026"],
      ["Stromkasten", "Beide 2025"],
    ]);
    // Offene Prüfungen und solche aus anderen Verträgen zählen nicht.
    const andere = await db.wartungsvertrag.create({
      data: { kundenNr, jahrespauschale: 1, beginn: t("2025-01-01"), abrechnungAb: t("2025-01-01") },
    });
    await fertig("2026-12-01", "Fremd", { vertragNr: andere.vertragNr });
    const offen = await pruefung("2027-01-01");
    await schreibe(offen.einsatzId, "Noch offen");
    expect((await letzteProtokolle(db, neu.auftragNr)).map((p) => p.protokoll)).toEqual([
      "Notlicht 2026",
      "Beide 2025",
    ]);
  });

  it("Monteure sehen Protokoll und Defekte, aber keine Preise", async () => {
    const { auftragNr, einsatzId } = await pruefung();
    await schreibe(einsatzId, "Gut");
    await meldeDefekt(db, einsatzId, meister, "Lampe", TAG);
    await db.auftrag.updateMany({
      where: { ausPruefungNr: auftragNr },
      data: { geschaetzteKosten: 77_777 },
    });
    const gesehen = await ladeErfassung(db, einsatzId, meister);
    expect(gesehen?.auftrag).toMatchObject({ protokoll: "Gut", reparaturen: [{ beschreibung: "Lampe" }] });
    expect(JSON.stringify(gesehen)).not.toMatch(/pauschale|kosten|77777|48000/i);
  });
});
