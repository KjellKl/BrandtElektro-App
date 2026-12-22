/**
 * Prüft, ob jedes Wort der Suche in einem der Felder vorkommt.
 * Läuft bewusst nicht in SQLite: dort unterscheidet die Suche bei Umlauten Groß- und Kleinschreibung.
 */
export function passtZurSuche(suche: string, felder: string[]): boolean {
  const text = felder.join("\n").toLocaleLowerCase("de-DE");
  return suche
    .toLocaleLowerCase("de-DE")
    .split(/\s+/)
    .every((wort) => text.includes(wort));
}
