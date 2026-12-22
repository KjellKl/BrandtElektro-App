# Die App auf einem Server betreiben

Danach erreichen alle die App verschlüsselt über eine eigene Adresse, auch vom Handy. Jede Nacht wird die Datenbank gesichert.

In den Beispielen heißt die Adresse `app.example.de`. Ersetz sie überall durch deine.

## Was du brauchst

- **Einen Server** mit Ubuntu 24.04 und mindestens 4 GB Arbeitsspeicher, z. B. einen kleinen Cloud-Server bei einem deutschen Anbieter. Die App speichert Kundendaten. Schließ mit dem Anbieter deshalb einen Vertrag zur Auftragsverarbeitung ab, das geht meist mit wenigen Klicks in der Kundenverwaltung.
- **Eine Adresse**, z. B. `app.example.de`. Leg beim Anbieter deiner Domain einen A-Eintrag an, der auf die IP-Adresse des Servers zeigt.
- **Offene Ports** 80 und 443, falls der Anbieter eine eigene Firewall hat.

## Einrichten

Melde dich auf dem Server an:

```bash
ssh root@app.example.de
```

Installiere die nötigen Programme und die automatischen Sicherheitsupdates:

```bash
apt update && apt install -y docker.io docker-compose-v2 docker-buildx git unattended-upgrades
```

Hol die App und leg den Ordner für die Sicherungen an:

```bash
git clone https://github.com/KjellKl/BrandtElektro-App.git /opt/brandt && cd /opt/brandt && install -d -m 700 -o 1000 -g 1000 sicherungen
```

Trag deine Adresse ein:

```bash
echo "ADRESSE=app.example.de" > .env
```

Starte die App. Beim ersten Mal dauert das einige Minuten:

```bash
docker compose up -d --build
```

Leg den Inhaber an. Der Befehl zeigt sein Startpasswort:

```bash
docker compose exec app npm run -s zugang -- "Vorname Nachname"
```

Öffne jetzt `https://app.example.de` und melde dich damit an. Unter „Mitarbeiter“ trägst du danach alle anderen ein und gibst ihnen ein Startpasswort. Deine Qualifikation, z. B. Meister, ergänzt du dort auch.

Auf dem Handy lässt sich die Seite im Browser-Menü über „Zum Startbildschirm“ ablegen.

Alle weiteren Befehle führst du auf dem Server im Ordner `/opt/brandt` aus.

## Sicherungen

Jede Nacht entsteht im Ordner `sicherungen` eine geprüfte Kopie, z. B. `brandt-2026-12-22.db`. Nach 30 Tagen wird sie gelöscht. Bevor eine neue Version die Datenbank ändert, entsteht zusätzlich eine Datei `vor-update-…`.

**Diese Kopien liegen auf demselben Server.** Geht er kaputt, sind auch sie weg. Mach deshalb beides:

1. Schalte beim Anbieter die automatischen Server-Backups ein.
2. Kopier die Sicherungen regelmäßig auf einen eigenen Rechner. Der Befehl läuft dort, nicht auf dem Server:

```bash
scp -r root@app.example.de:/opt/brandt/sicherungen .
```

Die Dateien enthalten alle Kundendaten. Bewahr sie geschützt auf und leg sie nie ins Repository.

Prüfe ab und zu, ob die Sicherung läuft:

```bash
docker compose logs --tail 20 sicherung && ls -l sicherungen
```

### Zurückspielen

Alles, was nach der Sicherung eingetragen wurde, fehlt danach. Der bisherige Stand bleibt als `ersetzt-….db` im selben Ordner erhalten.

```bash
docker compose stop app sicherung
```

```bash
docker compose run --rm --no-deps app sh betrieb/wiederherstellen.sh brandt-2026-12-22.db
```

```bash
docker compose up -d
```

## Neue Version einspielen

```bash
git pull && docker compose up -d --build
```

Die App ist dabei kurz nicht erreichbar. Mach das am besten abends.

Einmal im Monat solltest du auch die Grundpakete erneuern, damit Sicherheitslücken geschlossen werden:

```bash
docker compose pull caddy && docker compose build --pull && docker compose up -d && docker image prune -f
```

## Wenn etwas nicht geht

- **Die Seite lädt nicht:** Zeigt der A-Eintrag auf den Server, sind die Ports 80 und 443 offen? Der Grund steht meist hier:

```bash
docker compose ps && docker compose logs --tail 50 caddy app
```

- **Der einzige Inhaber hat sein Passwort vergessen:** Gib ihm mit demselben Befehl wie beim Einrichten ein neues Startpasswort.
- **Ein Handy ist weg:** Gib der Person unter „Mitarbeiter“ ein neues Startpasswort. Das verlorene Handy ist damit sofort abgemeldet.
