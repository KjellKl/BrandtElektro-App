import type { Status } from "./auswahl";
import { plusJahre } from "./vertragsregel";
import { plusTage } from "./woche";

// Meeting 2: Notlicht wird jährlich geprüft, der Stromkasten alle 2 Jahre.

export const PRUEFUNGEN = [
  {
    art: "notlicht",
    name: "Notlicht",
    jahre: 1,
    vertragsfeld: "letztePruefungNotlicht",
    auftragsfeld: "prueftNotlicht",
  },
  {
    art: "stromkasten",
    name: "Stromkasten",
    jahre: 2,
    vertragsfeld: "letztePruefungStromkasten",
    auftragsfeld: "prueftStromkasten",
  },
] as const;
export type Pruefart = (typeof PRUEFUNGEN)[number]["art"];

/** So viele Tage vorher wird erinnert. Die SPEC.md verlangt mindestens 14. */
export const VORLAUF_TAGE = 28;

type Umfang = { prueftNotlicht: boolean; prueftStromkasten: boolean };
/** Prüfaufträge sind mit der Jahrespauschale bezahlt: keine Rechnung, kein Angebot. */
export const istPruefauftrag = ({ prueftNotlicht, prueftStromkasten }: Umfang) =>
  prueftNotlicht || prueftStromkasten;

export type Pruefvertrag = {
  beginn: Date;
  ende: Date | null;
  letztePruefungNotlicht: Date | null;
  letztePruefungStromkasten: Date | null;
  auftraege: (Umfang & {
    auftragNr: number;
    status: Status;
    einsaetze: { datum: Date }[];
  })[];
};

const spaetester = (tage: (Date | null)[]) =>
  tage.reduce((bisher, tag) => (tag && (!bisher || tag > bisher) ? tag : bisher), null);

/**
 * Je Prüfung: wann zuletzt, wann wieder und welcher Auftrag dafür schon läuft.
 * Erledigte Prüfaufträge zählen mit ihrem letzten Einsatztag. Wird einer wieder geöffnet,
 * gilt dadurch von selbst wieder das vorige Datum.
 */
export function pruefstand(vertrag: Pruefvertrag) {
  return PRUEFUNGEN.map(({ art, name, jahre, vertragsfeld, auftragsfeld }) => {
    const auftraege = vertrag.auftraege.filter((auftrag) => auftrag[auftragsfeld]);
    const istOffen = ({ status }: { status: Status }) =>
      status === "offen" || status === "eingeplant";
    const zuletzt = spaetester([
      vertrag[vertragsfeld],
      ...auftraege
        .filter((auftrag) => !istOffen(auftrag))
        .flatMap(({ einsaetze }) => einsaetze.map(({ datum }) => datum)),
    ]);
    // Ohne bekannte Prüfung ist die erste zum Vertragsbeginn fällig, vorher nie.
    const wieder = zuletzt ? plusJahre(zuletzt, jahre) : vertrag.beginn;
    const faelligAm = wieder > vertrag.beginn ? wieder : vertrag.beginn;
    return {
      art,
      name,
      zuletzt,
      faelligAm: vertrag.ende && faelligAm >= vertrag.ende ? null : faelligAm,
      auftragNr: auftraege.find(istOffen)?.auftragNr ?? null,
    };
  });
}

type Stand = ReturnType<typeof pruefstand>[number];
export type OffenePruefung = Stand & { faelligAm: Date; auftragNr: null };

/** Prüfungen, für die sich ein Auftrag anlegen lässt. */
export const ohneAuftrag = (vertrag: Pruefvertrag) =>
  pruefstand(vertrag).filter(
    (stand): stand is OffenePruefung =>
      stand.faelligAm !== null && stand.auftragNr === null,
  );

export const stehtAn = ({ faelligAm }: { faelligAm: Date }, heute: Date) =>
  faelligAm <= plusTage(heute, VORLAUF_TAGE);

const namen = (pruefungen: { name: string }[]) =>
  pruefungen.map(({ name }) => name).join(" und ");

/** Was ein Prüfauftrag umfasst, z. B. „Notlicht und Stromkasten“. */
export const pruefumfang = (auftrag: Umfang) =>
  namen(PRUEFUNGEN.filter(({ auftragsfeld }) => auftrag[auftragsfeld]));

export const pruefbeschreibung = (arten: readonly Pruefart[]) =>
  `Prüfung laut Wartungsvertrag: ${namen(PRUEFUNGEN.filter(({ art }) => arten.includes(art)))}`;
