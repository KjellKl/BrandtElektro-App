# BrandtElektro-App

Aufträge, Einsätze und Abrechnung für Elektro Brandt & Söhne. Fachliche Grundlage ist `SPEC.md`, der Stand steht in `docs/backlog.md`.

## Starten

Voraussetzung ist Node.js 22 (ab 22.12).

```bash
npm install
npm run dev
```

Danach läuft die App unter http://localhost:3000. Die Datenbank `dev.db` entsteht beim ersten Start von selbst.

Beim ersten Öffnen legst du den Inhaber an. Wer lieber mit erfundenen Beispieldaten beginnt, führt vorher `npm run seed` aus und wählt dann eine der Personen.

**Achtung:** Die Anmeldung kommt ohne Passwort aus und ist kein Schutz. Die App ist deshalb nur auf dem eigenen Rechner erreichbar.

## Weitere Befehle

| Befehl | Wirkung |
|---|---|
| `npm run seed` | legt erfundene Mitarbeiter, Kunden, Aufträge, Materialien und Werkzeuge an, jeweils nur, wenn noch keine da sind |
| `npm test` | führt die Tests aus |
| `npm run typecheck` und `npm run lint` | prüfen den Code |
