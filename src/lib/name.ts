/** Name zum Vergleichen: Groß- und Kleinschreibung und doppelte Leerzeichen zählen nicht. */
export const normalerName = (name: string) =>
  name.normalize("NFC").trim().replace(/\s+/g, " ").toLocaleLowerCase("de-DE");
