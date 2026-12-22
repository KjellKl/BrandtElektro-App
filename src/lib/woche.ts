const TAG_MS = 86_400_000;

const wochentagFormat = new Intl.DateTimeFormat("de-DE", {
  weekday: "short",
  timeZone: "UTC",
});
const kurzFormat = new Intl.DateTimeFormat("de-DE", {
  day: "2-digit",
  month: "2-digit",
  timeZone: "UTC",
});

export const formatWochentag = (tag: Date) => wochentagFormat.format(tag);
export const formatTagKurz = (tag: Date) => kurzFormat.format(tag);

export const plusTage = (tag: Date, anzahl: number) =>
  new Date(tag.getTime() + anzahl * TAG_MS);

/** Montag der Woche, in der der Tag liegt. */
export const montag = (tag: Date) => plusTage(tag, -((tag.getUTCDay() + 6) % 7));

/** Kalenderwoche nach ISO 8601: Es zählt das Jahr, in dem der Donnerstag liegt. */
export function kalenderwoche(tag: Date): number {
  const donnerstag = plusTage(montag(tag), 3);
  const jahresbeginn = Date.UTC(donnerstag.getUTCFullYear(), 0, 1);
  return Math.floor((donnerstag.getTime() - jahresbeginn) / TAG_MS / 7) + 1;
}
