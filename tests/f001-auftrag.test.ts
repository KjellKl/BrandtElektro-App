import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { pruefeAuftrag } from "@/lib/auftrag-eingabe";
import {
  aendereAuftrag,
  findeAuftrag,
  legeAuftragAn,
  sucheAuftraege,
} from "@/lib/auftraege";
import { heute, leseNummer } from "@/lib/format";
import { findeKunde, sucheKunden } from "@/lib/kunden";
import { neueTestdatenbank } from "./testdatenbank";

const { db, aufraeumen } = neueTestdatenbank();
afterAll(aufraeumen);
beforeEach(async () => {
  await db.auftrag.deleteMany();
  await db.kunde.deleteMany();
});

const auftragFelder = {
  auftragsart: "Reparatur",
  beschreibung: "Sicherung fliegt raus",
  eingegangenAm: "2026-03-02",
  faelligAm: "",
};
const neuerKunde = {
  kundeModus: "neu",
  name: "Testkunde Müller",
  adresse: "Teststraße 1",
  kundentyp: "Privat",
  kundeSeit: "2026-03-02",
};

function eingabe(felder: Record<string, unknown>) {
  const ergebnis = pruefeAuftrag({ ...auftragFelder, ...felder });
  if (!ergebnis.ok) throw new Error(JSON.stringify(ergebnis.fehler));
  return ergebnis.eingabe;
}

function fehler(felder: Record<string, unknown>) {
  const ergebnis = pruefeAuftrag({ ...auftragFelder, ...neuerKunde, ...felder });
  return ergebnis.ok ? {} : ergebnis.fehler;
}

describe("Auftrag anlegen", () => {
  it("legt Auftrag und neuen Kunden zusammen an, Status ist offen", async () => {
    const { auftragNr } = await legeAuftragAn(db, eingabe(neuerKunde));
    const auftrag = await findeAuftrag(db, auftragNr);
    expect(auftrag).toMatchObject({
      status: "offen",
      termin: null,
      protokoll: null,
      faelligAm: null,
      eingegangenAm: new Date("2026-03-02T00:00:00Z"),
      kunde: { name: "Testkunde Müller", stammkunde: false },
    });
  });

  it("lässt sich vom Formular keinen anderen Status unterschieben", async () => {
    const auftrag = await legeAuftragAn(
      db,
      eingabe({ ...neuerKunde, status: "abgerechnet" }),
    );
    expect(auftrag.status).toBe("offen");
  });

  it("ordnet einem Kunden mehrere Aufträge zu (R1)", async () => {
    const { kundenNr } = await legeAuftragAn(db, eingabe(neuerKunde));
    await legeAuftragAn(
      db,
      eingabe({ kundeModus: "bestehend", kundenNr: String(kundenNr) }),
    );
    expect(await db.kunde.count()).toBe(1);
    expect((await findeKunde(db, kundenNr))?.auftraege).toHaveLength(2);
  });

  it("speichert keinen Auftrag ohne vorhandenen Kunden (R1)", async () => {
    await expect(
      legeAuftragAn(db, eingabe({ kundeModus: "bestehend", kundenNr: "99999" })),
    ).rejects.toMatchObject({ code: "P2025" });
    expect(await db.auftrag.count()).toBe(0);
  });

  it("löscht keinen Kunden, zu dem es noch Aufträge gibt (R1)", async () => {
    const { kundenNr } = await legeAuftragAn(db, eingabe(neuerKunde));
    await expect(db.kunde.delete({ where: { kundenNr } })).rejects.toThrow();
  });
});

describe("Auftrag bearbeiten", () => {
  it("ändert die Angaben, aber nicht den Status", async () => {
    const { auftragNr, kundenNr } = await legeAuftragAn(db, eingabe(neuerKunde));
    await db.auftrag.update({
      where: { auftragNr },
      data: { status: "erledigt", protokoll: "Alles geprüft" },
    });
    await aendereAuftrag(
      db,
      auftragNr,
      eingabe({
        kundeModus: "bestehend",
        kundenNr: String(kundenNr),
        beschreibung: "Neuer Text",
      }),
    );
    expect(await findeAuftrag(db, auftragNr)).toMatchObject({
      beschreibung: "Neuer Text",
      status: "erledigt",
      protokoll: "Alles geprüft",
    });
  });
});

describe("Pflichtfelder", () => {
  it("meldet alle fehlenden Felder auf einmal", () => {
    const ergebnis = pruefeAuftrag({ kundeModus: "neu" });
    expect(ergebnis.ok).toBe(false);
    expect(Object.keys(ergebnis.ok ? {} : ergebnis.fehler).sort()).toEqual([
      "adresse",
      "auftragsart",
      "beschreibung",
      "eingegangenAm",
      "kundeSeit",
      "kundentyp",
      "name",
    ]);
  });

  it("verlangt einen ausgewählten Kunden", () => {
    const meldung = { kundenNr: "Bitte einen Kunden auswählen." };
    expect(fehler({ kundeModus: "bestehend", kundenNr: "" })).toEqual(meldung);
    expect(fehler({ kundeModus: "bestehend" })).toEqual(meldung);
  });

  it("nimmt Leerzeichen nicht als Eingabe", () => {
    expect(fehler({ beschreibung: "   " })).toHaveProperty("beschreibung");
  });

  it("lehnt unmögliche Tage und unbekannte Auftragsarten ab", () => {
    expect(fehler({ eingegangenAm: "2026-02-30" })).toHaveProperty(
      "eingegangenAm",
    );
    expect(fehler({ auftragsart: "Umzug" })).toHaveProperty("auftragsart");
  });

  it("lehnt eine Fälligkeit vor dem Eingang ab, derselbe Tag ist erlaubt", () => {
    expect(fehler({ faelligAm: "2026-03-01" })).toHaveProperty("faelligAm");
    expect(fehler({ faelligAm: "2026-03-02" })).toEqual({});
  });
});

describe("Wiederfinden", () => {
  beforeEach(async () => {
    await legeAuftragAn(db, eingabe(neuerKunde));
    await legeAuftragAn(
      db,
      eingabe({
        ...neuerKunde,
        name: "Ökohof Test",
        kundentyp: "Firma",
        auftragsart: "Wartung",
        beschreibung: "Klingel 100% prüfen",
        eingegangenAm: "2026-03-05",
      }),
    );
  });
  const namen = async (filter: Parameters<typeof sucheAuftraege>[1]) =>
    (await sucheAuftraege(db, filter)).map((auftrag) => auftrag.kunde.name);

  it("zeigt die neuesten zuerst", async () => {
    expect(await namen({})).toEqual(["Ökohof Test", "Testkunde Müller"]);
  });

  it("findet über Name, Beschreibung und Nummer, auch bei Umlauten", async () => {
    expect(await namen({ suche: "ökohof" })).toEqual(["Ökohof Test"]);
    expect(await namen({ suche: "MÜLLER sicherung" })).toEqual([
      "Testkunde Müller",
    ]);
    const [neuester] = await sucheAuftraege(db);
    const nummer = `a-${String(neuester.auftragNr).padStart(4, "0")}`;
    expect(await namen({ suche: nummer })).toEqual(["Ökohof Test"]);
  });

  it("behandelt Prozentzeichen als normalen Text", async () => {
    expect(await namen({ suche: "%" })).toEqual(["Ökohof Test"]);
  });

  it("filtert nach Status und Auftragsart", async () => {
    expect(await namen({ auftragsart: "Wartung" })).toEqual(["Ökohof Test"]);
    expect(await namen({ status: "erledigt" })).toEqual([]);
  });

  it("findet Kunden und zählt ihre Aufträge", async () => {
    const treffer = await sucheKunden(db, "müller");
    expect(treffer).toHaveLength(1);
    expect(treffer[0]._count.auftraege).toBe(1);
  });
});

describe("Hilfen", () => {
  it("nimmt den Tag in Deutschland, nicht in UTC", () => {
    expect(heute(new Date("2026-06-30T22:30:00Z"))).toBe("2026-07-01");
  });
  it("liest nur gültige Nummern aus der Adresszeile", () => {
    expect(leseNummer("12")).toBe(12);
    for (const wert of ["0", "-1", "1.5", "abc", "", undefined]) {
      expect(leseNummer(wert)).toBeNull();
    }
  });
});
