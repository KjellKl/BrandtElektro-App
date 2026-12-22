import { execFileSync } from "node:child_process";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import {
  anmeldedaten,
  beendeSitzung,
  entzieheZugang,
  eroeffneSitzung,
  findeSitzung,
  istEingerichtet,
  passwortdaten,
  passwortwechsel,
  pruefeAnmeldung,
  richteEin,
  setzeStartpasswort,
  waehlePasswort,
} from "@/lib/anmeldung";
import { Regelverstoss, sammleFehler } from "@/lib/eingabe";
import {
  aendereMitarbeiter,
  findeMitarbeiter,
  ladeMitarbeiter,
  ladeZugangsstand,
  legeMitarbeiterAn,
} from "@/lib/mitarbeiter";
import { hashePasswort, passtPasswort, passwortproblem, zufallspasswort } from "@/lib/passwort";
import { neueTestdatenbank } from "./testdatenbank";

describe("Passwörter", () => {
  it("speichert nur einen Prüfwert, jedes Mal mit anderem Salz", async () => {
    const [a, b] = await Promise.all([hashePasswort("kabel-dose"), hashePasswort("kabel-dose")]);
    expect(a).not.toBe(b);
    expect(a).not.toContain("kabel");
    expect(await passtPasswort("kabel-dose", a)).toBe(true);
    expect(await passtPasswort("Kabel-dose", a)).toBe(false);
  });

  it("erkennt „ü“ auch, wenn ein Gerät es anders kodiert", async () => {
    expect(await passtPasswort("gru\u0308ne-dose", await hashePasswort("gr\u00fcne-dose"))).toBe(true);
  });

  it.each(["kurz", "mein-passwort", "abc12345xyz", "gero-ist-toll", "Brandt-2026!", "aaaaaaaaaaaa", "x".repeat(201)])(
    "lehnt „%s“ ab",
    (passwort) => expect(passwortproblem(passwort, "Gero Geselle")).not.toBeNull(),
  );

  it("erlaubt drei Wörter und das zufällige Startpasswort", () => {
    expect(passwortproblem("lampe kabel zange", "Gero Geselle")).toBeNull();
    for (let i = 0; i < 50; i++) expect(passwortproblem(zufallspasswort(), "Gero")).toBeNull();
  });

  it("Formulare verlangen alle Felder und die gleiche Wiederholung", () => {
    expect(sammleFehler(anmeldedaten.safeParse({}))).toHaveProperty("passwort");
    expect(sammleFehler(passwortdaten.safeParse({ neu: "a", wiederholung: "b" }))).toHaveProperty(
      "wiederholung",
    );
    expect(sammleFehler(passwortwechsel.safeParse({ neu: "a", wiederholung: "a" }))).toHaveProperty(
      "bisher",
    );
  });
});

describe("Zugang", () => {
  const { db, aufraeumen } = neueTestdatenbank();
  afterAll(aufraeumen);
  const START = "start-kabel-1";
  const EIGENES = "zange lampe dose";
  const JETZT = new Date("2027-01-10T10:00:00Z");
  const nach = (minuten: number) => new Date(JETZT.getTime() + minuten * 60_000);
  let ina: number;
  let gero: number;
  const feld = (arbeit: Promise<unknown>) =>
    arbeit.then(
      () => null,
      (fehler) => (fehler instanceof Regelverstoss ? fehler.feld : String(fehler)),
    );
  const melde = (name: string, passwort: string, jetzt = JETZT) =>
    pruefeAnmeldung(db, { name, passwort }, jetzt);

  beforeEach(async () => {
    await db.mitarbeiter.deleteMany();
    ina = await richteEin(db, { name: "Ina Inhaber", qualifikation: "Meister" }, "erstes geheimnis");
    gero = (
      await legeMitarbeiterAn(db, { name: "Gero Geselle", rolle: "Monteur", qualifikation: "Geselle" })
    ).mitarbeiterNr;
  });

  it("richtet nur einmal ein", async () => {
    expect(await findeMitarbeiter(db, ina)).toMatchObject({ rolle: "Inhaber" });
    expect(await istEingerichtet(db)).toBe(true);
    expect(await feld(richteEin(db, { name: "Eve", qualifikation: null }, EIGENES))).toBe("name");
    expect(await feld(richteEin(db, { mitarbeiterNr: ina }, EIGENES))).toBe("name");
    expect(await melde("Ina Inhaber", "erstes geheimnis")).toBe(ina);
  });

  it("bestehende Daten ohne Passwörter: nur ein vorhandener Inhaber bekommt den ersten Zugang", async () => {
    await db.zugang.deleteMany();
    expect(await istEingerichtet(db)).toBe(false);
    expect(await feld(richteEin(db, { name: "Eve", qualifikation: null }, EIGENES))).toBe("name");
    await expect(richteEin(db, { mitarbeiterNr: gero }, EIGENES)).rejects.toMatchObject({ code: "P2025" });
    expect(await richteEin(db, { mitarbeiterNr: ina }, EIGENES)).toBe(ina);
  });

  it("ohne Zugang keine Anmeldung, mit Startpasswort schon, Groß und Klein im Namen egal", async () => {
    expect(await melde("Gero Geselle", START)).toBeNull();
    await setzeStartpasswort(db, gero, START);
    expect(await melde("  gero  GESELLE ", START)).toBe(gero);
    expect(await melde("Gero Geselle", "falsch")).toBeNull();
    expect(await melde("Niemand", START)).toBeNull();
  });

  it("nach fünf falschen Versuchen ist fünf Minuten Pause, auch für das richtige Passwort", async () => {
    await setzeStartpasswort(db, gero, START);
    for (let i = 0; i < 5; i++) await melde("Gero Geselle", "falsch");
    expect(await melde("Gero Geselle", START, nach(4))).toBeNull();
    expect(await melde("Ina Inhaber", "erstes geheimnis")).toBe(ina);
    expect(await melde("Gero Geselle", START, nach(6))).toBe(gero);
    // Danach zählt es wieder von vorn.
    for (let i = 0; i < 4; i++) await melde("Gero Geselle", "falsch", nach(7));
    expect(await melde("Gero Geselle", START, nach(7))).toBe(gero);
  });

  it("die Sperre greift auch, wenn viele Versuche gleichzeitig kommen", async () => {
    await setzeStartpasswort(db, gero, START);
    const versuche = [...Array(7).fill("falsch"), START];
    const ergebnisse = await Promise.all(versuche.map((p) => melde("Gero Geselle", p)));
    expect(ergebnisse.every((e) => e === null)).toBe(true);
  });

  it("Sitzung: gilt 30 Tage, endet beim Abmelden, in der Datenbank steht das Geheimnis nicht", async () => {
    const token = await eroeffneSitzung(db, ina, JETZT);
    expect(JSON.stringify(await db.sitzung.findMany())).not.toContain(token);
    expect(await findeSitzung(db, token, JETZT)).toMatchObject({
      person: { mitarbeiterNr: ina },
      startpasswort: false,
    });
    expect(await findeSitzung(db, "geraten", JETZT)).toBeNull();
    expect(await findeSitzung(db, token, nach(30 * 24 * 60))).toBeNull();
    await beendeSitzung(db, token);
    expect(await findeSitzung(db, token, JETZT)).toBeNull();
  });

  it("mit Startpasswort muss die Person ein eigenes wählen", async () => {
    await setzeStartpasswort(db, gero, START);
    const token = await eroeffneSitzung(db, gero, JETZT);
    expect((await findeSitzung(db, token, JETZT))?.startpasswort).toBe(true);
    expect(await feld(waehlePasswort(db, gero, { neu: START }))).toBe("neu");
    expect(await feld(waehlePasswort(db, gero, { neu: "kurz" }))).toBe("neu");
    await waehlePasswort(db, gero, { neu: EIGENES });
    expect(await findeSitzung(db, token, JETZT)).toBeNull();
    expect(await melde("Gero Geselle", START)).toBeNull();
    expect(await melde("Gero Geselle", EIGENES)).toBe(gero);
  });

  it("später braucht es das bisherige Passwort, auch dabei greift die Sperre", async () => {
    expect(await feld(waehlePasswort(db, ina, { neu: EIGENES }, JETZT))).toBe("bisher");
    for (let i = 0; i < 4; i++) {
      await feld(waehlePasswort(db, ina, { bisher: "falsch", neu: EIGENES }, JETZT));
    }
    const richtig = { bisher: "erstes geheimnis", neu: EIGENES };
    expect(await feld(waehlePasswort(db, ina, richtig, JETZT))).toBe("bisher");
    expect(await feld(waehlePasswort(db, ina, richtig, nach(6)))).toBeNull();
    expect(await melde("Ina Inhaber", EIGENES, nach(6))).toBe(ina);
  });

  it("ein neues Startpasswort oder ein entzogener Zugang meldet überall ab", async () => {
    await setzeStartpasswort(db, gero, START);
    const eins = await eroeffneSitzung(db, gero, JETZT);
    await setzeStartpasswort(db, gero, "neuer-start-2");
    expect(await findeSitzung(db, eins, JETZT)).toBeNull();
    const zwei = await eroeffneSitzung(db, gero, JETZT);
    await entzieheZugang(db, gero);
    expect(await findeSitzung(db, zwei, JETZT)).toBeNull();
    expect(await melde("Gero Geselle", "neuer-start-2")).toBeNull();
    expect(await findeMitarbeiter(db, gero)).not.toBeNull();
  });

  it("mindestens ein Inhaber behält seinen Zugang", async () => {
    expect(await feld(entzieheZugang(db, ina))).toBe("zugang");
    await legeMitarbeiterAn(db, { name: "Ohne Zugang", rolle: "Inhaber", qualifikation: null });
    expect(await feld(entzieheZugang(db, ina))).toBe("zugang");
    const alsPlanung = { name: "Ina Inhaber", rolle: "Planung" as const, qualifikation: "Meister" as const };
    expect(await feld(aendereMitarbeiter(db, ina, alsPlanung))).toBe("rolle");
    expect(await istEingerichtet(db)).toBe(true);
  });

  it("jeden Namen gibt es nur einmal, weil man sich damit anmeldet", async () => {
    const eingabe = { name: "gero  geselle", rolle: "Buero" as const, qualifikation: null };
    expect(await feld(legeMitarbeiterAn(db, eingabe))).toBe("name");
    expect(await feld(aendereMitarbeiter(db, ina, { ...eingabe, rolle: "Inhaber" }))).toBe("name");
    // Von früher können noch zwei gleiche da sein. Dann gibt es keinen Zugang, bevor sie sich unterscheiden.
    await db.mitarbeiter.create({ data: { name: "Gero Geselle", rolle: "Monteur" } });
    expect(await feld(setzeStartpasswort(db, gero, START))).toBe("startpasswort");
  });

  it("Mitarbeiterdaten enthalten nie etwas vom Passwort", async () => {
    await setzeStartpasswort(db, gero, START);
    expect(JSON.stringify([await ladeMitarbeiter(db), await findeMitarbeiter(db, gero)])).not.toMatch(
      /scrypt|passwort/i,
    );
    const stand = await ladeZugangsstand(db);
    expect([stand(ina), stand(gero), stand(0)]).toEqual(["eigenes", "start", "keiner"]);
  });
});

describe("Zugang direkt am Server", () => {
  it("legt den ersten Inhaber an und lehnt unbekannte Namen ab", async () => {
    const { db, url, aufraeumen } = neueTestdatenbank();
    const rufe = (...name: string[]) =>
      execFileSync("npx", ["tsx", "scripts/zugang.ts", ...name], {
        env: { ...process.env, DATABASE_URL: url, OEFFENTLICH: "1" },
        stdio: "pipe",
      }).toString();
    try {
      const passwort = rufe("Ina Inhaber").match(/: (\S+)\n/)![1];
      expect(await pruefeAnmeldung(db, { name: "Ina Inhaber", passwort })).toBeTruthy();
      expect(() => rufe("Eve")).toThrow(/steht nicht in der Mitarbeiterliste/);
      expect(await db.mitarbeiter.count()).toBe(1);
    } finally {
      await aufraeumen();
    }
  }, 30_000);
});
