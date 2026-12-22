import { createHash, randomBytes } from "node:crypto";
import { z } from "zod";
import type { Prisma } from "@/generated/prisma/client";
import type { Datenbank } from "./db";
import { Regelverstoss } from "./eingabe";
import { pruefeName } from "./mitarbeiter";
import type { MitarbeiterEingabe } from "./mitarbeiter-eingabe";
import { normalerName } from "./name";
import { hashePasswort, passtPasswort, passwortproblem } from "./passwort";

// Zugang und Anmeldung. Die Passwörter liegen getrennt von den Mitarbeitern in einer eigenen
// Tabelle, damit sie nicht versehentlich mit auf eine Seite gelangen.

type Transaktion = Prisma.TransactionClient;

export const SITZUNG_TAGE = 30;
export const VERSUCHE = 5;
export const SPERRE_MINUTEN = 5;

export const ANMELDUNG_FALSCH = `Name oder Passwort stimmt nicht. Nach ${VERSUCHE} falschen Versuchen ist die Anmeldung für ${SPERRE_MINUTEN} Minuten gesperrt.`;

const eingabe = (meldung: string) => z.string(meldung).min(1, meldung).max(1000, meldung);

export const anmeldedaten = z.object({
  name: eingabe("Bitte deinen Namen angeben."),
  passwort: eingabe("Bitte dein Passwort angeben."),
});

const doppelt = {
  neu: eingabe("Bitte ein Passwort angeben."),
  wiederholung: eingabe("Bitte das Passwort wiederholen."),
};
const gleich = ({ neu, wiederholung }: { neu: string; wiederholung: string }) =>
  neu === wiederholung;
const UNGLEICH = {
  path: ["wiederholung"],
  message: "Die beiden Passwörter sind verschieden.",
};
export const passwortdaten = z.object(doppelt).refine(gleich, UNGLEICH);
export const passwortwechsel = z
  .object({ bisher: eingabe("Bitte dein bisheriges Passwort angeben."), ...doppelt })
  .refine(gleich, UNGLEICH);
export const startpasswortdaten = z.object({
  startpasswort: eingabe("Bitte ein Startpasswort angeben."),
});

const nachMinuten = (jetzt: Date, minuten: number) =>
  new Date(jetzt.getTime() + minuten * 60_000);
/** In der Datenbank steht nur der Prüfwert. Wer sie kopiert, kann sich damit nicht anmelden. */
const kennung = (token: string) => createHash("sha256").update(token).digest("hex");

/** Verlangt ein brauchbares Passwort und gibt den Prüfwert zurück. */
async function neuerHash(feld: string, passwort: string, name: string) {
  const problem = passwortproblem(passwort, name);
  if (problem) throw new Regelverstoss(feld, problem);
  return hashePasswort(passwort);
}

/**
 * Prüft das Passwort. Der Versuch zählt schon vorher, sonst ließen sich viele gleichzeitig
 * durchprobieren, bevor die Sperre greift.
 */
async function pruefeVersuch(
  db: Datenbank,
  mitarbeiterNr: number,
  passwort: string,
  jetzt: Date,
) {
  const hash = await db.$transaction(async (tx) => {
    const zugang = await tx.zugang.findUnique({ where: { mitarbeiterNr } });
    if (!zugang || (zugang.gesperrtBis && zugang.gesperrtBis > jetzt)) return null;
    const versuche = zugang.gesperrtBis ? 1 : zugang.fehlversuche + 1;
    await tx.zugang.update({
      where: { mitarbeiterNr },
      data: {
        fehlversuche: versuche,
        gesperrtBis: versuche >= VERSUCHE ? nachMinuten(jetzt, SPERRE_MINUTEN) : null,
      },
    });
    return zugang.passwortHash;
  });
  if (!hash) {
    // Gleich viel Arbeit wie sonst, damit die Dauer nicht verrät, ob es den Namen gibt.
    await hashePasswort(passwort);
    return false;
  }
  if (!(await passtPasswort(passwort, hash))) return false;
  await db.zugang.updateMany({
    where: { mitarbeiterNr, passwortHash: hash },
    data: { fehlversuche: 0, gesperrtBis: null },
  });
  return true;
}

/** Die Nummer der Person, wenn Name und Passwort stimmen, sonst null. */
export async function pruefeAnmeldung(
  db: Datenbank,
  { name, passwort }: z.output<typeof anmeldedaten>,
  jetzt = new Date(),
) {
  const gesucht = normalerName(name);
  const treffer = (
    await db.mitarbeiter.findMany({
      where: { zugang: { isNot: null } },
      select: { mitarbeiterNr: true, name: true },
    })
  ).filter((person) => normalerName(person.name) === gesucht);
  const nummer = treffer.length === 1 ? treffer[0].mitarbeiterNr : 0;
  return (await pruefeVersuch(db, nummer, passwort, jetzt)) ? nummer : null;
}

/** Eröffnet eine Sitzung und gibt das Geheimnis für das Cookie zurück. */
export async function eroeffneSitzung(
  db: Datenbank,
  mitarbeiterNr: number,
  jetzt = new Date(),
) {
  const token = randomBytes(32).toString("base64url");
  await db.sitzung.deleteMany({ where: { gueltigBis: { lte: jetzt } } });
  await db.sitzung.create({
    data: {
      kennung: kennung(token),
      mitarbeiterNr,
      gueltigBis: nachMinuten(jetzt, SITZUNG_TAGE * 24 * 60),
    },
  });
  return token;
}

/** Wer zu dem Geheimnis aus dem Cookie gehört und ob noch ein eigenes Passwort fehlt. */
export async function findeSitzung(db: Datenbank, token: string, jetzt = new Date()) {
  const sitzung = await db.sitzung.findUnique({
    where: { kennung: kennung(token), gueltigBis: { gt: jetzt } },
    select: {
      mitarbeiter: true,
      zugang: { select: { startpasswort: true } },
    },
  });
  return sitzung && { person: sitzung.mitarbeiter, startpasswort: sitzung.zugang.startpasswort };
}

export async function beendeSitzung(db: Datenbank, token: string) {
  await db.sitzung.deleteMany({ where: { kennung: kennung(token) } });
}

/** Legt den Zugang an oder ersetzt das Passwort. Alle bisherigen Sitzungen enden. */
async function schreibeZugang(
  tx: Transaktion,
  mitarbeiterNr: number,
  passwortHash: string,
  startpasswort: boolean,
) {
  const daten = { passwortHash, startpasswort, fehlversuche: 0, gesperrtBis: null };
  await tx.sitzung.deleteMany({ where: { mitarbeiterNr } });
  await tx.zugang.upsert({
    where: { mitarbeiterNr },
    create: { mitarbeiterNr, ...daten },
    update: daten,
  });
}

/** Der Inhaber gibt jemandem Zugang oder ein neues Passwort. Es gilt nur bis zur ersten Anmeldung. */
export async function setzeStartpasswort(
  db: Datenbank,
  mitarbeiterNr: number,
  passwort: string,
) {
  const { name } = await db.mitarbeiter.findUniqueOrThrow({ where: { mitarbeiterNr } });
  const hash = await neuerHash("startpasswort", passwort, name);
  await db.$transaction(async (tx) => {
    await pruefeName(tx, name, mitarbeiterNr, "startpasswort");
    await schreibeZugang(tx, mitarbeiterNr, hash, true);
  });
}

/**
 * Die Person wählt ein eigenes Passwort. Beim ersten Mal reicht die Anmeldung mit dem
 * Startpasswort, später braucht es das bisherige. Danach muss sie sich überall neu anmelden.
 */
export async function waehlePasswort(
  db: Datenbank,
  mitarbeiterNr: number,
  { bisher, neu }: { bisher?: string; neu: string },
  jetzt = new Date(),
) {
  const { passwortHash, startpasswort, mitarbeiter } = await db.zugang.findUniqueOrThrow({
    where: { mitarbeiterNr },
    include: { mitarbeiter: { select: { name: true } } },
  });
  if (!startpasswort && !(await pruefeVersuch(db, mitarbeiterNr, bisher ?? "", jetzt))) {
    throw new Regelverstoss(
      "bisher",
      `Das bisherige Passwort stimmt nicht. Nach ${VERSUCHE} falschen Versuchen musst du ${SPERRE_MINUTEN} Minuten warten.`,
    );
  }
  const hash = await neuerHash("neu", neu, mitarbeiter.name);
  if (await passtPasswort(neu, passwortHash)) {
    throw new Regelverstoss("neu", "Bitte ein anderes Passwort als bisher wählen.");
  }
  await db.$transaction((tx) => schreibeZugang(tx, mitarbeiterNr, hash, false));
}

const INHABER_MIT_ZUGANG = { rolle: "Inhaber", zugang: { isNot: null } } as const;

/** Nimmt jemandem den Zugang, z. B. wenn er den Betrieb verlässt. Einsätze und Stunden bleiben. */
export function entzieheZugang(db: Datenbank, mitarbeiterNr: number) {
  return db.$transaction(async (tx) => {
    await tx.zugang.delete({ where: { mitarbeiterNr } });
    if ((await tx.mitarbeiter.count({ where: INHABER_MIT_ZUGANG })) === 0) {
      throw new Regelverstoss("zugang", "Mindestens ein Inhaber braucht einen Zugang.");
    }
  });
}

export const istEingerichtet = async (db: Datenbank | Transaktion) =>
  (await db.mitarbeiter.count({ where: INHABER_MIT_ZUGANG })) > 0;

/**
 * Erster Start: Der Inhaber legt sich an und wählt sein Passwort. Gibt es schon Mitarbeiter,
 * aber noch keine Passwörter, bekommt ein vorhandener Inhaber seinen Zugang.
 */
export async function richteEin(
  db: Datenbank,
  wer: { mitarbeiterNr: number } | Omit<MitarbeiterEingabe, "rolle">,
  passwort: string,
) {
  const name =
    "name" in wer
      ? wer.name
      : (await db.mitarbeiter.findUniqueOrThrow({ where: { ...wer, rolle: "Inhaber" } })).name;
  const hash = await neuerHash("neu", passwort, name);
  return db.$transaction(async (tx) => {
    if (await istEingerichtet(tx)) {
      throw new Regelverstoss("name", "Die App ist schon eingerichtet. Lade die Seite neu.");
    }
    if ("name" in wer && (await tx.mitarbeiter.count()) > 0) {
      throw new Regelverstoss("name", "Es gibt schon Mitarbeiter. Lade die Seite neu.");
    }
    const { mitarbeiterNr } =
      "name" in wer
        ? await tx.mitarbeiter.create({
            data: { name: wer.name, qualifikation: wer.qualifikation, rolle: "Inhaber" },
          })
        : wer;
    await schreibeZugang(tx, mitarbeiterNr, hash, false);
    return mitarbeiterNr;
  });
}
