// Kalendertage (Eingang, Fälligkeit, Kunde seit) liegen als Mitternacht UTC in der Datenbank
// und werden auch in UTC ausgegeben. So verschiebt sich kein Tag durch Zeitzonen.
// Für den Termin eines Auftrags gilt dasselbe: 08:00 Uhr vor Ort liegt als 08:00 UTC in der Datenbank.

const tagFormat = new Intl.DateTimeFormat("de-DE", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  timeZone: "UTC",
});

const zeitpunktFormat = new Intl.DateTimeFormat("de-DE", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "UTC",
});

export const formatTag = (datum: Date) => tagFormat.format(datum);
export const formatZeitpunkt = (datum: Date) => zeitpunktFormat.format(datum);

/** Kalendertag als JJJJ-MM-TT, passend für Datumsfelder. */
export const tagAlsText = (datum: Date) => datum.toISOString().slice(0, 10);

/** Der heutige Tag in Deutschland als JJJJ-MM-TT. */
export function heute(jetzt = new Date()): string {
  return new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Europe/Berlin",
  }).format(jetzt);
}

export const formatAuftragNr = (nr: number) =>
  `A-${String(nr).padStart(4, "0")}`;
export const formatKundenNr = (nr: number) =>
  `K-${String(nr).padStart(4, "0")}`;

/** Liest eine Nummer aus der Adresszeile. Alles außer einer positiven ganzen Zahl ergibt null. */
export function leseNummer(wert: string | undefined): number | null {
  return wert && /^[1-9]\d{0,8}$/.test(wert) ? Number(wert) : null;
}

export const formatMaterialNr = (nr: number) =>
  `M-${String(nr).padStart(4, "0")}`;

export const formatWerkzeugNr = (nr: number) =>
  `W-${String(nr).padStart(4, "0")}`;

/** Menge oder Stunden mit höchstens zwei Nachkommastellen, z. B. „2,5“. */
export const formatZahl = (zahl: number) =>
  zahl.toLocaleString("de-DE", { maximumFractionDigits: 2 });

export const formatEuro = (cent: number) =>
  (cent / 100).toLocaleString("de-DE", { style: "currency", currency: "EUR" });

/** Echter Zeitpunkt, z. B. wann etwas erfasst wurde, in deutscher Zeit. */
export const formatMoment = (zeitpunkt: Date) =>
  zeitpunkt.toLocaleString("de-DE", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Europe/Berlin",
  });

export const formatAngebotNr = (nr: number) =>
  `AN-${String(nr).padStart(4, "0")}`;

/** Zahl für ein Eingabefeld: ohne Tausenderpunkt, sonst ließe sie sich nicht wieder speichern. */
export const alsZahleneingabe = (zahl: number) =>
  formatZahl(zahl).replaceAll(".", "");

export const formatRechnungsNr = (nr: number) =>
  `R-${String(nr).padStart(4, "0")}`;

export const formatVertragNr = (nr: number) =>
  `V-${String(nr).padStart(4, "0")}`;
