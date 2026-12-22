import type { Prisma } from "@/generated/prisma/client";
import type { Qualifikation, Rolle } from "./auswahl";
import { istGesperrt } from "./angebotsregel";
import type { Datenbank } from "./db";
import { KeinRecht, Regelverstoss } from "./eingabe";
import { heute, tagAlsText } from "./format";
import { bucheAb } from "./material";
import type { StundenEingabe } from "./einsatz-eingabe";
import type { VerbrauchEingabe } from "./material-eingabe";
import { istPruefauftrag } from "./pruefregel";
import { darf } from "./rechte";

// Was nach der Arbeit passiert: Stunden und Material erfassen, Auftrag erledigen.

type Transaktion = Prisma.TransactionClient;
export type Person = {
  mitarbeiterNr: number;
  rolle: Rolle;
  qualifikation: Qualifikation | null;
};

/** BR4, bewusst ohne Betrag, weil Monteure die Meldung sehen. */
export const GESPERRT =
  "Die Arbeit ist noch nicht freigegeben, auf dem Angebot fehlen Unterschriften. Frag im Büro nach, bevor du anfängst oder weitermachst.";

/** Den eigenen Einsatz erfasst jeder selbst, Inhaber und Planung auch die der anderen. */
const darfErfassen = (person: Person, einsatz: { mitarbeiterNr: number }) =>
  einsatz.mitarbeiterNr === person.mitarbeiterNr || darf(person.rolle, "planen");

/** Lehrlinge erfassen nur, den Auftrag schließt jemand mit abgeschlossener Ausbildung. */
export const darfErledigen = (person: Person) =>
  darf(person.rolle, "planen") ||
  person.qualifikation === "Geselle" ||
  person.qualifikation === "Meister";

/** Der Einsatz, wenn die Person daran noch etwas eintragen darf. */
export async function holeEinsatz(tx: Transaktion, einsatzId: number, person: Person) {
  const einsatz = await tx.einsatz.findUniqueOrThrow({
    where: { einsatzId },
    include: { auftrag: { include: { angebot: true } } },
  });
  if (!darfErfassen(person, einsatz)) throw new KeinRecht();
  if (einsatz.auftrag.status !== "eingeplant") {
    throw new Regelverstoss(
      "auftrag",
      `Der Auftrag ist schon ${einsatz.auftrag.status}, es lässt sich nichts mehr ändern.`,
    );
  }
  if (istGesperrt(einsatz.auftrag)) {
    throw new Regelverstoss("auftrag", GESPERRT);
  }
  return einsatz;
}

/** Hält Beginn und Dauer so fest, wie sie wirklich waren. Beides zählt für den Zuschlag (BR3). */
export function erfasseStunden(
  db: Datenbank,
  einsatzId: number,
  person: Person,
  zeit: StundenEingabe,
  jetzt = new Date(),
) {
  return db.$transaction(async (tx) => {
    const einsatz = await holeEinsatz(tx, einsatzId, person);
    if (tagAlsText(einsatz.datum) > heute(jetzt)) {
      throw new Regelverstoss(
        "stunden",
        "Der Einsatz liegt noch in der Zukunft. Stunden trägst du danach ein.",
      );
    }
    await tx.einsatz.update({
      where: { einsatzId },
      data: { ...zeit, erfasstAm: jetzt },
    });
  });
}

export function erfasseMaterial(
  db: Datenbank,
  einsatzId: number,
  person: Person,
  { materialNr, menge }: VerbrauchEingabe,
) {
  return db.$transaction(async (tx) => {
    const { auftragNr } = await holeEinsatz(tx, einsatzId, person);
    await bucheAb(tx, materialNr, menge);
    const { einkaufspreis } = await tx.material.findUniqueOrThrow({
      where: { materialNr },
    });
    await tx.materialverbrauch.create({
      data: {
        auftragNr,
        materialNr,
        menge,
        einkaufspreis,
        erfasstVon: person.mitarbeiterNr,
      },
    });
  });
}

/** Ändert die Menge eines Eintrags. Menge 0 entfernt ihn, das Material kommt zurück ins Lager. */
export function aendereVerbrauch(
  db: Datenbank,
  einsatzId: number,
  person: Person,
  verbrauchId: number,
  menge: number,
) {
  return db.$transaction(async (tx) => {
    const { auftragNr } = await holeEinsatz(tx, einsatzId, person);
    // Der Eintrag muss zum Auftrag dieses Einsatzes gehören, sonst fehlt das Recht dafür.
    const verbrauch = await tx.materialverbrauch.findUniqueOrThrow({
      where: { verbrauchId, auftragNr },
    });
    await bucheAb(tx, verbrauch.materialNr, menge - verbrauch.menge);
    if (menge === 0) {
      await tx.materialverbrauch.delete({ where: { verbrauchId } });
    } else {
      await tx.materialverbrauch.update({
        where: { verbrauchId },
        data: { menge },
      });
    }
  });
}

export function erledigeAuftrag(
  db: Datenbank,
  einsatzId: number,
  person: Person,
) {
  return db.$transaction(async (tx) => {
    const { auftrag, auftragNr } = await holeEinsatz(tx, einsatzId, person);
    if (!darfErledigen(person)) throw new KeinRecht();
    const offen = await tx.einsatz.findMany({
      where: { auftragNr, erfasstAm: null },
      include: { mitarbeiter: true },
    });
    if (offen.length > 0) {
      const namen = new Set(offen.map((einsatz) => einsatz.mitarbeiter.name));
      throw new Regelverstoss(
        "auftrag",
        `Es fehlen noch Stunden von: ${[...namen].join(", ")}.`,
      );
    }
    if (istPruefauftrag(auftrag) && !auftrag.protokoll) {
      throw new Regelverstoss("auftrag", "Das Protokoll der Prüfung fehlt noch.");
    }
    await tx.auftrag.update({
      where: { auftragNr },
      data: { status: "erledigt" },
    });
  });
}

/** Nimmt „erledigt“ zurück. Abgerechnete Aufträge bleiben zu. */
export function oeffneAuftragWieder(db: Datenbank, auftragNr: number) {
  return db.$transaction(async (tx) => {
    const { status } = await tx.auftrag.findUniqueOrThrow({
      where: { auftragNr },
    });
    if (status !== "erledigt") {
      throw new Regelverstoss(
        "auftrag",
        `Der Auftrag ist ${status} und lässt sich nicht wieder öffnen.`,
      );
    }
    await tx.auftrag.update({
      where: { auftragNr },
      // Das Material kann sich jetzt ändern, deshalb wird über den Rabatt neu entschieden.
      data: { status: "eingeplant", rabattEntscheidung: null },
    });
  });
}

/** Verbautes Material eines Auftrags, ohne Preise. */
export function ladeVerbrauch(db: Datenbank, auftragNr: number) {
  return db.materialverbrauch.findMany({
    where: { auftragNr },
    select: {
      verbrauchId: true,
      menge: true,
      erfasstAm: true,
      material: { select: { bezeichnung: true, einheit: true } },
      person: { select: { name: true } },
    },
    orderBy: { verbrauchId: "asc" },
  });
}

/** Alles für die Einsatzseite. null, wenn es den Einsatz nicht gibt oder er die Person nichts angeht. */
export async function ladeErfassung(
  db: Datenbank,
  einsatzId: number,
  person: Person,
) {
  const einsatz = await db.einsatz.findUnique({
    where: { einsatzId },
    select: {
      einsatzId: true,
      datum: true,
      beginn: true,
      stunden: true,
      erfasstAm: true,
      mitarbeiterNr: true,
      mitarbeiter: { select: { name: true } },
      auftrag: {
        select: {
          auftragNr: true,
          auftragsart: true,
          beschreibung: true,
          status: true,
          protokoll: true,
          prueftNotlicht: true,
          prueftStromkasten: true,
          reparaturen: {
            select: { auftragNr: true, beschreibung: true },
            orderBy: { auftragNr: "asc" },
          },
          kunde: { select: { name: true, adresse: true } },
          einsaetze: {
            select: {
              einsatzId: true,
              datum: true,
              erfasstAm: true,
              mitarbeiter: { select: { name: true } },
            },
            orderBy: [{ datum: "asc" }, { einsatzId: "asc" }],
          },
        },
      },
    },
  });
  if (!einsatz || !darfErfassen(person, einsatz)) return null;
  // Getrennt geladen, damit die Beträge nicht mit auf die Seite gelangen.
  const kosten = await db.auftrag.findUniqueOrThrow({
    where: { auftragNr: einsatz.auftrag.auftragNr },
    select: { geschaetzteKosten: true, angebot: true },
  });
  return {
    ...einsatz,
    gesperrt: istGesperrt(kosten),
    verbrauch: await ladeVerbrauch(db, einsatz.auftrag.auftragNr),
  };
}
