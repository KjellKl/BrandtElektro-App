import type { Prisma } from "@/generated/prisma/client";
import type { Datenbank } from "./db";
import { Regelverstoss } from "./eingabe";
import { formatMaterialNr, formatZahl } from "./format";
import type { MaterialEingabe } from "./material-eingabe";
import { passtZurSuche } from "./suche";

export async function sucheMaterial(db: Datenbank, suche = "") {
  const material = await db.material.findMany();
  return material
    .filter((eintrag) =>
      passtZurSuche(suche.trim(), [
        eintrag.bezeichnung,
        formatMaterialNr(eintrag.materialNr),
      ]),
    )
    .sort((a, b) => a.bezeichnung.localeCompare(b.bezeichnung, "de-DE"));
}

export function findeMaterial(db: Datenbank, materialNr: number) {
  return db.material.findUnique({ where: { materialNr } });
}

/** Auswahl beim Erfassen. Bewusst ohne Preis und Bestand, weil Monteure sie bekommen. */
export async function materialZurAuswahl(db: Datenbank) {
  const material = await db.material.findMany({
    select: { materialNr: true, bezeichnung: true, einheit: true },
  });
  return material.sort((a, b) =>
    a.bezeichnung.localeCompare(b.bezeichnung, "de-DE"),
  );
}

export type MaterialZurAuswahl = Awaited<
  ReturnType<typeof materialZurAuswahl>
>[number];

export function legeMaterialAn(db: Datenbank, eingabe: MaterialEingabe) {
  return db.material.create({ data: eingabe });
}

/**
 * Ändert ein Material. Hat inzwischen jemand Material verbaut, würde der eingetippte Bestand
 * das überschreiben. Deshalb zählt, welchen Bestand das Formular beim Öffnen gezeigt hat.
 */
export function aendereMaterial(
  db: Datenbank,
  materialNr: number,
  bestandBeimOeffnen: number,
  { lagerbestand, ...eingabe }: MaterialEingabe,
) {
  return db.$transaction(async (tx) => {
    const { lagerbestand: aktuell } = await tx.material.findUniqueOrThrow({
      where: { materialNr },
    });
    const geaendert = lagerbestand !== bestandBeimOeffnen;
    if (geaendert && aktuell !== bestandBeimOeffnen) {
      throw new Regelverstoss(
        "lagerbestand",
        `Der Bestand hat sich inzwischen auf ${formatZahl(aktuell)} geändert. Lade die Seite neu und trag ihn noch einmal ein.`,
      );
    }
    return tx.material.update({
      where: { materialNr },
      data: { ...eingabe, lagerbestand: geaendert ? lagerbestand : aktuell },
    });
  });
}

/** Bucht vom Lager ab, bei negativer Menge zurück. Der Bestand darf unter null fallen. */
export async function bucheAb(
  tx: Prisma.TransactionClient,
  materialNr: number,
  menge: number,
) {
  const { lagerbestand } = await tx.material.findUniqueOrThrow({
    where: { materialNr },
  });
  await tx.material.update({
    where: { materialNr },
    // Gerundet, sonst sammeln sich winzige Rechenfehler an.
    data: { lagerbestand: Math.round((lagerbestand - menge) * 100) / 100 },
  });
}
