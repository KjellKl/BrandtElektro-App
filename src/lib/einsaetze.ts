import type { Prisma } from "@/generated/prisma/client";
import { FREIGABETEXTE, pruefeFreigabe } from "./angebotsregel";
import type { Datenbank } from "./db";
import { Regelverstoss } from "./eingabe";
import type { EinsatzEingabe } from "./einsatz-eingabe";
import {
  beginnZeitpunkt,
  findeLehrlingeAllein,
  formatUhrzeit,
  spanne,
  ueberschneiden,
  type Zeitangabe,
} from "./einsatzregeln";
import { formatAuftragNr, formatTag } from "./format";
import { plusTage } from "./woche";

type Transaktion = Prisma.TransactionClient;

const wann = (einsatz: Zeitangabe) =>
  `am ${formatTag(einsatz.datum)}, ${formatUhrzeit(einsatz)} Uhr`;

/**
 * BR1 für die noch geplanten Einsätze eines Auftrags. Erfasste Lehrlingsstunden sind geleistet.
 */
async function findeVerstoesse(tx: Transaktion, auftragNr: number) {
  const einsaetze = await tx.einsatz.findMany({
    where: { auftragNr },
    include: { mitarbeiter: true },
  });
  return findeLehrlingeAllein(einsaetze)
    .filter((einsatz) => !einsatz.erfasstAm)
    .map((einsatz) => ({
      einsatz,
      schluessel: [einsatz.einsatzId, spanne(einsatz).von, einsatz.stunden].join("|"),
    }));
}

/**
 * Führt eine Änderung aus und lehnt sie ab, wenn dadurch ein Lehrling allein wäre (BR1).
 * Was schon vorher so war, blockiert nicht: Hat der Geselle weniger Stunden erfasst als geplant,
 * muss sich der Auftrag trotzdem weiter planen lassen.
 */
export async function mitLehrlingsregel<T>(
  tx: Transaktion,
  auftraege: number[],
  feld: string,
  aenderung: () => Promise<T>,
): Promise<T> {
  const vorher = new Set<string>();
  for (const auftragNr of auftraege) {
    for (const verstoss of await findeVerstoesse(tx, auftragNr)) {
      vorher.add(verstoss.schluessel);
    }
  }
  const ergebnis = await aenderung();
  for (const auftragNr of auftraege) {
    const neu = (await findeVerstoesse(tx, auftragNr)).find(
      ({ schluessel }) => !vorher.has(schluessel),
    );
    if (neu) {
      throw new Regelverstoss(
        feld,
        `${neu.einsatz.mitarbeiter.name} ist Lehrling und wäre beim Auftrag ${formatAuftragNr(auftragNr)} ${wann(neu.einsatz)}, ganz oder zeitweise allein. Es muss die ganze Zeit ein Geselle oder Meister dabei sein.`,
      );
    }
  }
  return ergebnis;
}

async function pruefeDoppelbelegung(
  tx: Transaktion,
  mitarbeiterNr: number,
  zeit: Zeitangabe,
) {
  // Ein Einsatz dauert höchstens 24 Stunden, deshalb reichen die Nachbartage.
  const einsaetze = await tx.einsatz.findMany({
    where: {
      mitarbeiterNr,
      datum: { gte: plusTage(zeit.datum, -1), lte: plusTage(zeit.datum, 1) },
    },
    include: { mitarbeiter: true },
  });
  const gleichzeitig = einsaetze.filter((e) => ueberschneiden(e, zeit));
  if (gleichzeitig.length > 1) {
    // Der eben gespeicherte Einsatz hat genau diese Zeit, gemeldet wird der andere.
    const anderer =
      gleichzeitig.find(
        (e) => formatUhrzeit(e) !== formatUhrzeit(zeit) || +e.datum !== +zeit.datum,
      ) ?? gleichzeitig[0];
    throw new Regelverstoss(
      "team",
      `${anderer.mitarbeiter.name} ist ${wann(anderer)}, schon beim Auftrag ${formatAuftragNr(anderer.auftragNr)} eingeplant.`,
    );
  }
}

/** Status und Termin des Auftrags folgen aus seinen Einsätzen. */
async function aktualisiereAuftrag(tx: Transaktion, auftragNr: number) {
  const erster = await tx.einsatz.findFirst({
    where: { auftragNr },
    orderBy: [{ datum: "asc" }, { beginn: "asc" }],
  });
  await tx.auftrag.update({
    where: { auftragNr },
    data: {
      status: erster ? "eingeplant" : "offen",
      termin: erster ? beginnZeitpunkt(erster) : null,
    },
  });
}

async function pruefePlanbar(tx: Transaktion, auftragNr: number) {
  const auftrag = await tx.auftrag.findUniqueOrThrow({ where: { auftragNr } });
  if (auftrag.status !== "offen" && auftrag.status !== "eingeplant") {
    throw new Regelverstoss(
      "team",
      `Der Auftrag ist schon ${auftrag.status} und lässt sich nicht mehr planen.`,
    );
  }
}

/** Ein Team arbeitet zur selben Zeit am selben Auftrag, je Person gibt es einen Einsatz. Erfasste gehören nicht mehr dazu. */
async function findeTeameinsaetze(tx: Transaktion, einsatzId: number) {
  const { auftragNr, datum, beginn, stunden } =
    await tx.einsatz.findUniqueOrThrow({ where: { einsatzId } });
  return tx.einsatz.findMany({
    where: { auftragNr, datum, beginn, stunden, erfasstAm: null },
    orderBy: { einsatzId: "asc" },
  });
}

async function findeAenderbaresTeam(tx: Transaktion, einsatzId: number) {
  const { erfasstAm } = await tx.einsatz.findUniqueOrThrow({
    where: { einsatzId },
  });
  if (erfasstAm) {
    throw new Regelverstoss(
      "team",
      "Für diesen Einsatz sind schon Stunden erfasst, er lässt sich nicht mehr umplanen.",
    );
  }
  return findeTeameinsaetze(tx, einsatzId);
}

async function speichereTeam(
  tx: Transaktion,
  auftragNr: number,
  bisher: { einsatzId: number; mitarbeiterNr: number }[],
  { team, ...zeit }: EinsatzEingabe,
) {
  await pruefePlanbar(tx, auftragNr);
  const personen = await tx.mitarbeiter.findMany({
    where: { mitarbeiterNr: { in: team } },
  });
  if (
    personen.length !== team.length ||
    personen.some((person) => !person.qualifikation)
  ) {
    throw new Regelverstoss(
      "team",
      "Eingeplant werden können nur Lehrlinge, Gesellen und Meister.",
    );
  }

  const bleibt = bisher.filter((e) => team.includes(e.mitarbeiterNr));
  const ids = bleibt.map((e) => e.einsatzId);
  await mitLehrlingsregel(tx, [auftragNr], "team", async () => {
    await tx.einsatz.deleteMany({
      where: {
        einsatzId: { in: bisher.map((e) => e.einsatzId), notIn: ids },
      },
    });
    await tx.einsatz.updateMany({
      where: { einsatzId: { in: ids } },
      data: zeit,
    });
    await tx.einsatz.createMany({
      data: team
        .filter((nr) => !bleibt.some((e) => e.mitarbeiterNr === nr))
        .map((mitarbeiterNr) => ({ ...zeit, auftragNr, mitarbeiterNr })),
    });
    for (const nr of team) await pruefeDoppelbelegung(tx, nr, zeit);
  });
  await aktualisiereAuftrag(tx, auftragNr);
}

// Geprüft wird nach dem Schreiben. Bei einem Verstoß macht die Transaktion alles rückgängig.

export function planeEinsatz(
  db: Datenbank,
  auftragNr: number,
  eingabe: EinsatzEingabe,
) {
  return db.$transaction(async (tx) => {
    // BR4: Ohne Freigabe wird niemand losgeschickt.
    const auftrag = await tx.auftrag.findUniqueOrThrow({
      where: { auftragNr },
      include: { angebot: true },
    });
    const freigabe = pruefeFreigabe(auftrag);
    if (freigabe !== "frei") {
      throw new Regelverstoss(
        "team",
        `Der Auftrag lässt sich noch nicht einplanen. ${FREIGABETEXTE[freigabe]}.`,
      );
    }
    await speichereTeam(tx, auftragNr, [], eingabe);
  });
}

/** Verschiebt oder besetzt den Einsatz für das ganze Team um. */
export function aendereEinsatz(
  db: Datenbank,
  einsatzId: number,
  eingabe: EinsatzEingabe,
) {
  return db.$transaction(async (tx) => {
    const bisher = await findeAenderbaresTeam(tx, einsatzId);
    await speichereTeam(tx, bisher[0].auftragNr, bisher, eingabe);
  });
}

/** Sagt den Einsatz für das ganze Team ab. */
export function sageEinsatzAb(db: Datenbank, einsatzId: number) {
  return db.$transaction(async (tx) => {
    const bisher = await findeAenderbaresTeam(tx, einsatzId);
    const { auftragNr } = bisher[0];
    await pruefePlanbar(tx, auftragNr);
    await mitLehrlingsregel(tx, [auftragNr], "team", () =>
      tx.einsatz.deleteMany({
        where: { einsatzId: { in: bisher.map((e) => e.einsatzId) } },
      }),
    );
    await aktualisiereAuftrag(tx, auftragNr);
  });
}

export async function findeEinsatz(db: Datenbank, einsatzId: number) {
  const einsatz = await db.einsatz.findUnique({
    where: { einsatzId },
    include: { auftrag: { include: { kunde: true } } },
  });
  if (!einsatz) return null;
  const team = await findeTeameinsaetze(db, einsatzId);
  return { ...einsatz, team: team.map((e) => e.mitarbeiterNr) };
}

/** Einsätze in einem Zeitraum. Mit Mitarbeiternummer nur die dieser Person. */
export function ladeEinsaetze(
  db: Datenbank,
  filter: {
    von?: Date;
    bis?: Date;
    mitarbeiterNr?: number;
    auftragNr?: number;
  },
) {
  const { von, bis, mitarbeiterNr, auftragNr } = filter;
  // Bewusst nur diese Felder: Monteure sehen Einsatzort und Aufgabe, sonst nichts.
  return db.einsatz.findMany({
    where: { datum: { gte: von, lte: bis }, mitarbeiterNr, auftragNr },
    select: {
      einsatzId: true,
      datum: true,
      beginn: true,
      stunden: true,
      erfasstAm: true,
      mitarbeiter: {
        select: { mitarbeiterNr: true, name: true, qualifikation: true },
      },
      auftrag: {
        select: {
          auftragNr: true,
          auftragsart: true,
          status: true,
          beschreibung: true,
          kunde: { select: { name: true, adresse: true } },
        },
      },
    },
    orderBy: [{ datum: "asc" }, { beginn: "asc" }, { einsatzId: "asc" }],
  });
}

export type Planeinsatz = Awaited<ReturnType<typeof ladeEinsaetze>>[number];

export const istPlanbar = (einsatz: Planeinsatz) =>
  !einsatz.erfasstAm && einsatz.auftrag.status === "eingeplant";

/** Fasst Einsätze desselben Teams zu einem Eintrag zusammen. */
export function nachTeams(einsaetze: Planeinsatz[]) {
  const teams = new Map<string, Planeinsatz & { team: string[] }>();
  for (const einsatz of einsaetze) {
    const { auftrag, datum, beginn, stunden, erfasstAm, mitarbeiter } = einsatz;
    const schluessel = [
      auftrag.auftragNr,
      +datum,
      beginn,
      stunden,
      Boolean(erfasstAm),
    ].join("|");
    const eintrag = teams.get(schluessel);
    if (eintrag) eintrag.team.push(mitarbeiter.name);
    else teams.set(schluessel, { ...einsatz, team: [mitarbeiter.name] });
  }
  return [...teams.values()];
}

/** Aufträge, die noch niemand übernommen hat, die dringendsten zuerst. */
export function ladeNichtEingeplante(db: Datenbank) {
  return db.auftrag.findMany({
    where: { status: "offen" },
    include: { kunde: true, angebot: true },
    orderBy: [
      { faelligAm: { sort: "asc", nulls: "last" } },
      { eingegangenAm: "asc" },
    ],
  });
}
