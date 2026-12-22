# Entscheidungen

| Datum | Was | Warum |
|---|---|---|
| 2026-12-22 | **Designrichtung: technisch und präzise, aber warm.** Heller Steinton als Fläche, Anthrazit für Text und Menü, Kupferorange nur für Hauptaktionen, aktiven Menüpunkt und den Status „offen“. Überschriften in Bricolage Grotesque, Text in IBM Plex Sans, Icons von lucide. Farben, Radien und Schatten stehen in `src/app/globals.css`. | Passt zum Elektrohandwerk und bleibt bei vielen Tabellen gut lesbar. |
| 2026-12-22 | **Keine Anmeldung in F-001.** Die App ist bis dahin nur auf dem eigenen Rechner erreichbar (`localhost`). Rollen kommen mit F-002. | Erst dort unterscheiden sich die Rechte: Das Büro darf die Planung nur ansehen. |
| 2026-12-22 | **Kunden- und Auftragsnummern vergibt die App fortlaufend**, angezeigt als K-0001 und A-0001. | Die SPEC.md gibt kein Format vor. |
| 2026-12-22 | **Pflichtfelder:** beim Kunden Name, Adresse, Kundentyp und „Kunde seit“ (vorbelegt mit heute), beim Auftrag Kunde, Auftragsart, Beschreibung und Eingangsdatum. Die Fälligkeit ist freiwillig, darf aber nicht vor dem Eingang liegen. | Nicht jeder Kunde nennt am Telefon eine Frist. |
| 2026-12-22 | **Status, Termin und Protokoll sind nur sichtbar, nicht von Hand änderbar.** | Sie ergeben sich aus späteren Abläufen wie Planung und Abrechnung. |
| 2026-12-22 | **Kein Löschen von Kunden und Aufträgen.** | Die SPEC.md sieht es nicht vor. |
| 2026-12-22 | **Die Suche läuft in der App statt in der Datenbank.** | SQLite unterscheidet bei Umlauten Groß- und Kleinschreibung, „ökohof“ fände „Ökohof“ nicht. |
