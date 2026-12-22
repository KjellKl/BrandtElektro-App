# BrandtElektro-App

Aufträge, Einsätze und Abrechnung für Elektro Brandt & Söhne. Fachliche Grundlage ist `SPEC.md`, der Stand steht in `docs/backlog.md`.

## Starten

Voraussetzung ist Node.js 22 (ab 22.12).

```bash
npm install
npm run dev
```

Danach läuft die App unter http://localhost:3000. Die Datenbank `dev.db` entsteht beim ersten Start von selbst.

## Weitere Befehle

| Befehl | Wirkung |
|---|---|
| `npm run seed` | legt erfundene Beispieldaten an, wenn noch keine Kunden da sind |
| `npm test` | führt die Tests aus |
| `npm run typecheck` und `npm run lint` | prüfen den Code |
