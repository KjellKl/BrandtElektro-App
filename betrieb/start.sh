#!/bin/sh
# Startet die App auf dem Server. Bringt eine neue Version Änderungen an der Datenbank mit,
# wird vorher gesichert. Klappt die Sicherung nicht, startet die App nicht.
set -e
if [ -f /daten/app.db ] && ! npx prisma migrate status > /dev/null 2>&1; then
  npx tsx scripts/sicherung.ts vor-update
fi
npx prisma migrate deploy
exec node node_modules/next/dist/bin/next start -H 0.0.0.0 -p 3000
