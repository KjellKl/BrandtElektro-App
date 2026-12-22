import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { KeinRecht } from "@/lib/eingabe";
import {
  aendereEinsatz,
  ladeEinsaetze,
  nachTeams,
  planeEinsatz,
  sageEinsatzAb,
} from "@/lib/einsaetze";
import { einsatzdaten } from "@/lib/einsatz-eingabe";
import {
  aendereVerbrauch,
  erfasseMaterial,
  erfasseStunden,
  erledigeAuftrag,
  ladeErfassung,
  oeffneAuftragWieder,
  type Person,
} from "@/lib/erfassung";
import {
  aendereMaterial,
  legeMaterialAn,
  materialZurAuswahl,
} from "@/lib/material";
import { materialdaten, verbrauchsdaten } from "@/lib/material-eingabe";
import { neueTestdatenbank } from "./testdatenbank";

const { db, aufraeumen } = neueTestdatenbank();
afterAll(aufraeumen);

let auftrag: number;
let kabel: number;
let lehrling: Person;
let geselle: Person;
let inhaber: Person;
let buero: Person;
let fremder: Person;

const TAG = "2026-03-02";
const DANACH = new Date("2026-03-02T15:00:00Z");

beforeEach(async () => {
  await db.materialverbrauch.deleteMany();
  await db.material.deleteMany();
  await db.einsatz.deleteMany();
  await db.auftrag.deleteMany();
  await db.kunde.deleteMany();
  await db.mitarbeiter.deleteMany();
  const person = (
    name: string,
    qualifikation: Person["qualifikation"],
    rolle: Person["rolle"] = "Monteur",
  ) => db.mitarbeiter.create({ data: { name, qualifikation, rolle } });
  lehrling = await person("Lara Lehrling", "Lehrling");
  geselle = await person("Gero Geselle", "Geselle");
  fremder = await person("Fred Fremd", "Geselle");
  inhaber = await person("Ina Inhaber", "Meister", "Inhaber");
  buero = await person("Bea Büro", null, "Buero");
  auftrag = (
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
  await planeEinsatz(db, auftrag, zeit([lehrling, geselle]));
  kabel = (
    await legeMaterialAn(db, {
      bezeichnung: "Kabel",
      einheit: "m",
      einkaufspreis: 120,
      lagerbestand: 10,
    })
  ).materialNr;
});

const zeit = (team: Person[], beginn = "08:00", stunden = "4", datum = TAG) =>
  einsatzdaten.parse({
    datum,
    beginn,
    stunden,
    team: team.map((person) => person.mitarbeiterNr),
  });
const einsatzVon = async ({ mitarbeiterNr }: Person) =>
  (await db.einsatz.findFirstOrThrow({ where: { mitarbeiterNr } })).einsatzId;
const erfasse = async (person: Person, stunden = 4, wer = person) =>
  erfasseStunden(db, await einsatzVon(person), wer, { beginn: "08:00", stunden }, DANACH);
const verbaue = async (menge: number, person = geselle) =>
  erfasseMaterial(db, await einsatzVon(geselle), person, {
    materialNr: kabel,
    menge,
  });
const bestand = async () =>
  (await db.material.findUniqueOrThrow({ where: { materialNr: kabel } }))
    .lagerbestand;
const status = async () =>
  (await db.auftrag.findUniqueOrThrow({ where: { auftragNr: auftrag } })).status;

describe("Stunden erfassen", () => {
  it("ersetzt die geplante Dauer und merkt sich, dass erfasst wurde", async () => {
    await erfasse(geselle, 5.5);
    const einsatz = await db.einsatz.findUniqueOrThrow({
      where: { einsatzId: await einsatzVon(geselle) },
    });
    expect(einsatz).toMatchObject({ stunden: 5.5, erfasstAm: DANACH });
  });

  it("lässt sich korrigieren, bis der Auftrag erledigt ist", async () => {
    await erfasse(geselle, 5);
    await erfasse(geselle, 3);
    await erfasse(lehrling, 3);
    await erledigeAuftrag(db, await einsatzVon(geselle), geselle);
    await expect(erfasse(geselle, 4)).rejects.toThrow(/schon erledigt/);
  });

  it("geht nicht für Einsätze in der Zukunft", async () => {
    await expect(
      erfasseStunden(
        db,
        await einsatzVon(geselle),
        geselle,
        { beginn: "08:00", stunden: 4 },
        new Date("2026-03-01T12:00:00Z"),
      ),
    ).rejects.toThrow(/Zukunft/);
  });
});

describe("Rechte beim Erfassen", () => {
  it("erlaubt nur den eigenen Einsatz, Inhaber und Planung auch andere", async () => {
    await expect(erfasse(geselle, 4, fremder)).rejects.toThrow(KeinRecht);
    await expect(erfasse(geselle, 4, lehrling)).rejects.toThrow(KeinRecht);
    await expect(erfasse(geselle, 4, buero)).rejects.toThrow(KeinRecht);
    await expect(verbaue(1, fremder)).rejects.toThrow(KeinRecht);
    await erfasse(geselle, 4, inhaber);
    expect(await bestand()).toBe(10);
  });

  it("zeigt fremde Einsätze nicht an", async () => {
    const id = await einsatzVon(geselle);
    expect(await ladeErfassung(db, id, fremder)).toBeNull();
    expect(await ladeErfassung(db, id, geselle)).not.toBeNull();
  });

  it("gibt Monteuren nirgends Preise oder Bestände", async () => {
    await verbaue(2);
    const daten = JSON.stringify([
      await ladeErfassung(db, await einsatzVon(geselle), geselle),
      await materialZurAuswahl(db),
      await ladeEinsaetze(db, { mitarbeiterNr: geselle.mitarbeiterNr }),
    ]);
    expect(daten).toContain("Kabel");
    expect(daten).not.toMatch(/preis|bestand/i);
  });

  it("lässt keine Einträge anderer Aufträge ändern", async () => {
    await verbaue(2);
    const { verbrauchId } = await db.materialverbrauch.findFirstOrThrow();
    const { auftragNr } = await db.auftrag.create({
      data: {
        auftragsart: "Reparatur",
        beschreibung: "Anderer",
        eingegangenAm: new Date(TAG),
        geschaetzteKosten: 20000,
        kunde: { connect: { kundenNr: (await db.kunde.findFirstOrThrow()).kundenNr } },
      },
    });
    await planeEinsatz(db, auftragNr, zeit([fremder]));
    await expect(
      aendereVerbrauch(db, await einsatzVon(fremder), fremder, verbrauchId, 1),
    ).rejects.toThrow();
    expect(await bestand()).toBe(8);
  });
});

describe("Material und Lagerbestand (R3)", () => {
  it("bucht beim Erfassen ab und hält fest, wer es war", async () => {
    await verbaue(2.5);
    expect(await bestand()).toBe(7.5);
    expect(await db.materialverbrauch.findFirst()).toMatchObject({
      menge: 2.5,
      auftragNr: auftrag,
      erfasstVon: geselle.mitarbeiterNr,
      erfasstAm: expect.any(Date),
    });
  });

  it("gleicht beim Ändern und Entfernen den Unterschied aus", async () => {
    await verbaue(4);
    const id = await einsatzVon(geselle);
    const { verbrauchId } = await db.materialverbrauch.findFirstOrThrow();
    await aendereVerbrauch(db, id, geselle, verbrauchId, 1.5);
    expect(await bestand()).toBe(8.5);
    await aendereVerbrauch(db, id, geselle, verbrauchId, 0);
    expect(await bestand()).toBe(10);
    expect(await db.materialverbrauch.count()).toBe(0);
  });

  it("darf unter null fallen und rechnet ohne Rundungsreste", async () => {
    await verbaue(12);
    expect(await bestand()).toBe(-2);
    await verbaue(0.1);
    await verbaue(0.2);
    expect(await bestand()).toBe(-2.3);
  });

  it("überschreibt beim Bearbeiten keinen zwischenzeitlichen Verbrauch", async () => {
    const daten = { bezeichnung: "Kabel neu", einheit: "m", einkaufspreis: 130 };
    await verbaue(3);
    // Nur der Name geändert, das Formular zeigte noch 10.
    await aendereMaterial(db, kabel, 10, { ...daten, lagerbestand: 10 });
    expect(await bestand()).toBe(7);
    await expect(
      aendereMaterial(db, kabel, 10, { ...daten, lagerbestand: 50 }),
    ).rejects.toMatchObject({ feld: "lagerbestand" });
    await aendereMaterial(db, kabel, 7, { ...daten, lagerbestand: 50 });
    expect(await bestand()).toBe(50);
  });
});

describe("Auftrag erledigen", () => {
  it("verlangt die Stunden aller und nennt, wer fehlt", async () => {
    await erfasse(geselle);
    const id = await einsatzVon(geselle);
    await expect(erledigeAuftrag(db, id, geselle)).rejects.toThrow(
      "Es fehlen noch Stunden von: Lara Lehrling.",
    );
    await erfasse(lehrling);
    await erledigeAuftrag(db, id, geselle);
    expect(await status()).toBe("erledigt");
    await expect(verbaue(1)).rejects.toThrow(/schon erledigt/);
  });

  it("ist Lehrlingen und Fremden nicht erlaubt", async () => {
    await erfasse(geselle);
    await erfasse(lehrling);
    await expect(
      erledigeAuftrag(db, await einsatzVon(lehrling), lehrling),
    ).rejects.toThrow(KeinRecht);
    await expect(
      erledigeAuftrag(db, await einsatzVon(geselle), fremder),
    ).rejects.toThrow(KeinRecht);
  });

  it("lässt sich zurücknehmen, solange nicht abgerechnet ist", async () => {
    await expect(oeffneAuftragWieder(db, auftrag)).rejects.toThrow();
    await db.auftrag.update({
      where: { auftragNr: auftrag },
      data: { status: "erledigt" },
    });
    await oeffneAuftragWieder(db, auftrag);
    expect(await status()).toBe("eingeplant");
    await db.auftrag.update({
      where: { auftragNr: auftrag },
      data: { status: "abgerechnet" },
    });
    await expect(oeffneAuftragWieder(db, auftrag)).rejects.toThrow();
  });
});

describe("Planen nach dem Erfassen", () => {
  it("lässt erfasste Einsätze nicht mehr umplanen oder absagen", async () => {
    await erfasse(geselle);
    const id = await einsatzVon(geselle);
    await expect(
      aendereEinsatz(db, id, zeit([geselle], "09:00")),
    ).rejects.toThrow(/schon Stunden erfasst/);
    await expect(sageEinsatzAb(db, id)).rejects.toThrow(/schon Stunden erfasst/);
  });

  it("BR1: weniger erfasste Stunden des Gesellen blockieren die weitere Planung nicht", async () => {
    await erfasse(geselle, 2);
    await planeEinsatz(db, auftrag, zeit([geselle], "08:00", "2", "2026-03-04"));
    expect(await db.einsatz.count()).toBe(3);
  });

  it("BR1: gilt für neue und verschobene Einsätze weiter", async () => {
    await erfasse(geselle, 2);
    await expect(
      planeEinsatz(db, auftrag, zeit([lehrling], "08:00", "2", "2026-03-04")),
    ).rejects.toThrow(/ist Lehrling/);
    await expect(
      aendereEinsatz(
        db,
        await einsatzVon(lehrling),
        zeit([lehrling], "08:00", "4", "2026-03-04"),
      ),
    ).rejects.toThrow(/ist Lehrling/);
  });

  it("trennt im Plan erfasste von geplanten Einsätzen", async () => {
    await erfasse(geselle, 4);
    const teams = nachTeams(await ladeEinsaetze(db, { auftragNr: auftrag }));
    expect(teams.map((eintrag) => eintrag.team)).toEqual([
      ["Lara Lehrling"],
      ["Gero Geselle"],
    ]);
  });
});

describe("Eingaben", () => {
  const material = (felder: Record<string, string>) =>
    materialdaten.safeParse({
      bezeichnung: "Dose",
      einheit: "Stück",
      einkaufspreis: "1,15",
      lagerbestand: "5",
      ...felder,
    });

  it("rechnet Preise in ganze Cent um", () => {
    expect(material({}).data?.einkaufspreis).toBe(115);
    expect(material({ einkaufspreis: "19.99" }).data?.einkaufspreis).toBe(1999);
    expect(material({ einkaufspreis: "0" }).success).toBe(true);
  });

  it("lehnt mehrdeutige und unsinnige Zahlen ab", () => {
    for (const wert of ["", "-1", "1.000", "abc", "1,234"]) {
      expect(material({ einkaufspreis: wert }).success, wert).toBe(false);
    }
    for (const menge of ["", "0", "-2", "1.000"]) {
      expect(
        verbrauchsdaten.safeParse({ materialNr: "1", menge }).success,
        menge,
      ).toBe(false);
    }
  });
});
