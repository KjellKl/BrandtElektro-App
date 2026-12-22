# BrandtElektro-App

Aufträge, Einsätze und Abrechnung für Elektro Brandt & Söhne. Fachliche Grundlage ist `SPEC.md`, der Stand steht in `docs/backlog.md`.

## Starten

Voraussetzung ist Node.js 22 (ab 22.12).

```bash
npm install
npm run dev
```

Danach läuft die App unter http://localhost:3000. Die Datenbank `dev.db` entsteht beim ersten Start von selbst.

Beim ersten Öffnen legst du den Inhaber an und wählst sein Passwort. Allen anderen gibt der Inhaber unter „Mitarbeiter“ ein Startpasswort.

Wer lieber mit erfundenen Beispieldaten beginnt, führt vorher `npm run seed` aus. Danach meldest du dich zum Beispiel als „Ina Inhaber“, „Paul Planer“, „Bea Büro“ oder „Gero Geselle“ an, das Passwort ist immer `kabel-dose-lampe`.

So gestartet ist die App nur auf dem eigenen Rechner erreichbar. Wie sie auf einen Server kommt, damit alle sie auch vom Handy nutzen können, steht in [docs/betrieb.md](docs/betrieb.md).

## Weitere Befehle

| Befehl | Wirkung |
|---|---|
| `npm run seed` | legt erfundene Mitarbeiter, Kunden, Aufträge, Materialien und Werkzeuge an, jeweils nur, wenn noch keine da sind |
| `npm run zugang -- "Vorname Nachname"` | gibt jemandem ein neues Startpasswort, z. B. wenn der einzige Inhaber seins vergessen hat |
| `npm test` | führt die Tests aus |
| `npm run typecheck` und `npm run lint` | prüfen den Code |
