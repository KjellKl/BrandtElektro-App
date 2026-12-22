#!/bin/sh
# Spielt eine Sicherung zurück. Vorher müssen app und sicherung gestoppt sein, siehe docs/betrieb.md.
# Der bisherige Stand bleibt als /sicherungen/ersetzt-<Zeit>.db erhalten.
set -e
datei="/sicherungen/$(basename "${1:?Bitte den Namen der Sicherung angeben, z. B. brandt-2026-12-22.db}")"
if [ ! -f "$datei" ]; then
  echo "Diese Sicherung gibt es nicht. Vorhanden sind:"
  ls /sicherungen
  exit 1
fi
if [ -f /daten/app.db ]; then
  alt="/sicherungen/ersetzt-$(date +%Y-%m-%d-%H%M%S).db"
  cp /daten/app.db "$alt"
  chmod 600 "$alt"
  echo "Bisheriger Stand: $(basename "$alt")"
fi
cp "$datei" /daten/app.db.neu
rm -f /daten/app.db-journal /daten/app.db-wal /daten/app.db-shm
mv /daten/app.db.neu /daten/app.db
echo "Wiederhergestellt: $(basename "$datei")"
