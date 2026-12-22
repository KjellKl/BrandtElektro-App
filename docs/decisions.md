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
| 2026-12-22 | **F-002: Anmeldung ohne Passwort.** Man wählt seinen Namen aus. Beim ersten Start legt sich der Inhaber selbst an. Vor dem Einsatz im Betrieb durch eine echte Anmeldung ersetzen (`src/lib/sitzung.ts`). | Reicht, um die Rollen auf dem eigenen Rechner auszuprobieren. |
| 2026-12-22 | **Rechte:** Inhaber und Planung planen, das Büro sieht den Plan nur an. Aufträge und Kunden bearbeiten Inhaber, Planung und Büro. Mitarbeiter pflegt nur der Inhaber. Geprüft wird beim Öffnen jeder Seite und bei jedem Speichern. | Rollen und Rechte sowie W2 in der SPEC.md. |
| 2026-12-22 | **Monteure sehen nur eigene Einsätze** mit Zeit, Kundenname, Adresse und Aufgabe. | Der Name gehört zum Einsatzort, sonst findet man die Klingel nicht. |
| 2026-12-22 | **BR1, „zur selben Zeit“:** Ein Geselle oder Meister muss die ganze Zeit des Lehrlings abdecken, mehrere dürfen sich lückenlos abwechseln. Die Regel gilt auch beim Umplanen, Absagen und beim Ändern einer Qualifikation. | Sonst wäre der Lehrling zeitweise doch allein. |
| 2026-12-22 | **Niemand ist gleichzeitig auf zwei Einsätzen.** | Annahme, die SPEC.md sagt dazu nichts. |
| 2026-12-22 | **Status und Termin folgen aus den Einsätzen.** Mit dem ersten Einsatz wird ein Auftrag „eingeplant“, ohne Einsätze wieder „offen“. Der Termin ist der Beginn des frühesten Einsatzes. | So können sich Plan und Auftrag nicht widersprechen. |
| 2026-12-22 | **`stunden` am Einsatz ist zunächst die geplante Dauer** in Viertelstunden. F-003 ersetzt sie durch die tatsächliche. | Die SPEC.md kennt nur ein Feld. |
| 2026-12-22 | **Qualifikation ist freiwillig, außer bei Monteuren.** Ohne Qualifikation lässt sich niemand einplanen. | Im Büro arbeitet nicht unbedingt jemand mit Handwerksausbildung. |
| 2026-12-22 | **`notdienst` und `zuschlag_erlassen` fehlen am Einsatz noch.** | Sie kommen mit F-006, das sie braucht. |
| 2026-12-22 | **F-003: Zusätzliches Feld `erfasst_am` am Einsatz**, das nicht in der SPEC.md steht. | Die tatsächlichen Stunden ersetzen die geplanten. Ohne das Feld wüsste niemand, welche von beiden dort stehen. |
| 2026-12-22 | **Stunden trägt jeder für den eigenen Einsatz ein**, frühestens am Tag des Einsatzes. Inhaber und Planung dürfen das auch für andere. | Sonst bliebe ein Auftrag offen, wenn jemand krank wird. |
| 2026-12-22 | **Erledigen dürfen Gesellen und Meister aus dem Team sowie Inhaber und Planung**, sobald alle Stunden da sind. Inhaber und Planung können es zurücknehmen, solange nicht abgerechnet ist. | Annahme, die SPEC.md sagt dazu nichts. |
| 2026-12-22 | **Erfasste Einsätze lassen sich nicht mehr umplanen.** | Die Arbeit ist geleistet. |
| 2026-12-22 | **BR1 prüft beim Planen nur, was eine Änderung neu verursacht.** | Hat der Geselle weniger Stunden erfasst als geplant, ließe sich der Auftrag sonst nicht mehr weiterplanen. |
| 2026-12-22 | **Der Lagerbestand darf unter null fallen** und wird dann rot angezeigt. | Verbautes Material muss auf die Rechnung, auch wenn die Bestandszahl nicht stimmt. |
| 2026-12-22 | **Preise liegen in ganzen Cent in der Datenbank.** Mengen haben höchstens zwei Nachkommastellen. | So entstehen beim Rechnen keine Rundungsfehler. |
| 2026-12-22 | **Monteure sehen weder Preise noch Bestände.** Material pflegen Inhaber, Planung und Büro. | Rollen und Rechte in der SPEC.md. |
| 2026-12-22 | **F-004: Zusätzliches Feld `geschaetzte_kosten` am Auftrag**, das nicht in der SPEC.md steht. Die SPEC.md bleibt auf Wunsch unverändert. | BR4 braucht einen Betrag, bevor es ein Angebot gibt. |
| 2026-12-22 | **Ohne Schätzung oder Angebot lässt sich kein Auftrag einplanen.** Für BR4 zählt der höhere der beiden Beträge, auch bei Notdiensten. | Sonst ließe sich die Regel durch Weglassen umgehen. Eine Ausnahme nennt die SPEC.md nicht. |
| 2026-12-22 | **Steigen die Kosten nach dem Einplanen auf 1.500 €**, bleiben die Einsätze im Plan. Stunden und Material sind gesperrt, bis beide unterschrieben haben. | BR4 verlangt die Unterschriften vor Arbeitsbeginn. |
| 2026-12-22 | **Unterschriften verfallen**, wenn sich Betrag, Kunde, Auftragsart oder Beschreibung ändern. Zurücknehmen geht nur, solange nichts erfasst ist. | Die Unterschrift gilt für das, was auf dem Papier stand. |
| 2026-12-22 | **Der Kunde unterschreibt auf Papier, das Büro hakt es ab.** Für den Inhaber unterschreibt nur die Rolle Inhaber. | Rollen und Rechte in der SPEC.md. |
| 2026-12-22 | **Der Ausdruck enthält weder Steuerhinweis noch Firmenanschrift.** | Beides fehlt in der SPEC.md und muss vor dem echten Einsatz ergänzt werden. |
| 2026-12-22 | **F-005: Je Qualifikation ein Stundensatz**, den nur der Inhaber einträgt. Ohne die nötigen Sätze lässt sich nichts abrechnen. | Die SPEC.md nennt keinen Betrag, nur „einstellbar, eventuell getrennt nach Qualifikation“. |
| 2026-12-22 | **Material kostet, was es beim Erfassen gekostet hat.** Der Preis steht dafür beim Materialverbrauch, zusätzlich zur SPEC.md. Vorher erfasstes Material bekam den Preis vom Tag der Umstellung. | Spätere Preisänderungen sollen schon geleistete Arbeit nicht verändern. |
| 2026-12-22 | **Rechnungen erstellen Büro und Inhaber**, die Planung sieht sie nur. | Rollen und Rechte in der SPEC.md. |
| 2026-12-22 | **Eine erstellte Rechnung ändert sich nie mehr.** Kundendaten und Positionen sind Kopien, der Auftrag ist danach gesperrt. Eine Stornierung gibt es nicht. | Was der Kunde bekommen hat, muss nachvollziehbar bleiben. |
| 2026-12-22 | **Jede Position ist auf ganze Cent gerundet**, der Betrag ist ihre Summe. | So lässt sich die Rechnung auf dem Papier nachrechnen. |
| 2026-12-22 | **Der Kunde sieht beim Material nur Menge und Endpreis**, nicht Einkaufspreis und Aufschlag. | Annahme, die SPEC.md sagt dazu nichts. |
| 2026-12-22 | **Die Vorschau warnt, sperrt aber nicht**, wenn die Rechnung über dem Angebot liegt oder Notdienstzuschlag (F-006) oder Rabatt (F-007) noch fehlen. | Beides folgt in Phase 2. |
| 2026-12-22 | **Status und Rabatt der Rechnung fehlen noch im Datenmodell.** | Sie kommen mit F-008 und F-007, die sie brauchen. |
| 2026-12-22 | **Die Rechnung enthält keine Firmenanschrift, Steuernummer, Mehrwertsteuer oder Bankverbindung.** | Nichts davon steht in der SPEC.md. Vor dem echten Einsatz ergänzen. |
| 2026-12-22 | **F-006: Notdienst gilt täglich von 18 bis 7 Uhr sowie ganztägig am Wochenende und an den zehn gesetzlichen Feiertagen in Berlin.** Die Auftragsart spielt keine Rolle. | Annahme aus der SPEC.md, Berlin ist festgelegt. |
| 2026-12-22 | **Der 1,5-fache Satz gilt nur für die Zeit im Notdienst**, nicht für den ganzen Einsatz. Er ist auf ganze Cent gerundet. | So festgelegt, die SPEC.md lässt es offen. |
| 2026-12-22 | **Die 80 € fallen einmal je Anfahrt an**, sobald ein Teil der Arbeit im Notdienst lag. Wer sich beim selben Auftrag zeitlich überschneidet, gehört zu einer Anfahrt. | So festgelegt, die SPEC.md lässt es offen. |
| 2026-12-22 | **Der Erlass gilt für die ganze Anfahrt** und streicht höheren Satz und Pauschale. Möglich ist er zwischen Erledigen und Abrechnen, nur für den Inhaber. Kommt später jemand mit Notdienstzeit dazu, entscheidet der Inhaber neu. | BR3 und W1. |
| 2026-12-22 | **`notdienst` aus der SPEC.md steht nicht in der Datenbank**, die App berechnet es aus Tag, Beginn und Stunden. | Ein gespeicherter Wert könnte der Uhrzeit widersprechen. |
| 2026-12-22 | **Beim Erfassen trägt man auch den tatsächlichen Beginn ein.** Bei früher erfassten Einsätzen gilt der geplante. | Sonst wäre der Zuschlag falsch, wenn jemand später anfängt als geplant. |
| 2026-12-22 | **F-007: Für die Grenze von 5.000 € zählt der Einkaufspreis je Auftrag.** Genau 5.000 € reichen noch nicht. | BR2 sagt „über 5.000 €“, der Einkaufspreis ist eine Annahme aus der SPEC.md. |
| 2026-12-22 | **Die 20 % gelten auf den Materialpreis mit Aufschlag** und stehen als eigene Zeile auf der Rechnung. | So festgelegt, die SPEC.md lässt es offen. |
| 2026-12-22 | **Ohne Entscheidung des Inhabers entsteht bei einem Rabattfall keine Rechnung.** Sie steht im zusätzlichen Feld `rabatt_entscheidung` am Auftrag, das nicht in der SPEC.md vorkommt. | Eine Rechnung lässt sich nicht mehr ändern, ein vergessener Rabatt also nicht nachtragen. |
| 2026-12-22 | **Die Entscheidung verfällt**, wenn der Auftrag wieder geöffnet wird oder einen anderen Kunden bekommt. | Sie galt für dieses Material und diesen Kunden. |
| 2026-12-22 | **F-008: Die 21, 35 und 49 Tage aus BR5 zählen ab dem Rechnungsdatum.** | So festgelegt. Die 1. Mahnung kommt damit eine Woche nach Ablauf des Zahlungsziels. |
| 2026-12-22 | **Die App verschickt keine Mahnungen.** Das Büro druckt sie und bestätigt den Versand, den Anwalt hält die App nur fest. | So mahnt niemand, wenn das Geld gerade eingegangen ist. |
| 2026-12-22 | **Keine Stufe wird übersprungen**, zwischen zwei Schritten liegen mindestens 14 Tage. | Der Kunde soll auch nach einer späten Mahnung Zeit zum Zahlen haben. |
| 2026-12-22 | **Auf der Mahnung stehen 7 Tage Zahlungsfrist**, keine Gebühren und keine Zinsen. | Die SPEC.md nennt dazu nichts. |
| 2026-12-22 | **Zusätzliche Datumsfelder an der Rechnung** für jeden Mahnschritt und die Zahlung, die nicht in der SPEC.md stehen. Der Status folgt aus ihnen. Teilzahlungen gibt es nicht. | Für die Fristen und zum Zurücknehmen muss die App wissen, wann was passiert ist. |
| 2026-12-22 | **F-009: Die Jahrespauschale wird zu Beginn jedes Vertragsjahrs fällig**, eine Rechnung pro Jahr. Das Büro erstellt sie nach einer Vorschau. | Annahme aus der SPEC.md, von Markus noch nicht bestätigt. |
| 2026-12-22 | **Eine Rechnung gehört zu einem Auftrag oder zu einem Vertragsjahr.** Alle fertigen Rechnungen und Mahnungen liegen jetzt unter `/rechnungen/…`. | So laufen Zahlung und Mahnung für beide gleich. |
| 2026-12-22 | **Zusätzliche Felder, die nicht in der SPEC.md stehen:** Enddatum und `abrechnung_ab` am Vertrag, `vertragsjahr` an der Rechnung. | Verträge können enden, und schon auf Papier abgerechnete Jahre dürfen nicht doppelt berechnet werden. |
| 2026-12-22 | **Ein begonnenes Vertragsjahr wird voll berechnet.** Verträge lassen sich beenden, aber nicht löschen. | Die SPEC.md nennt keine anteilige Berechnung, und die Rechnungen brauchen ihren Vertrag. |
| 2026-12-22 | **Der Beginn steht nach der ersten Rechnung fest**, und ein Kunde mit Vertrag bleibt Firmenkunde. | Sonst passen Rechnungen und Vertragsjahre nicht mehr zusammen, und R7 wäre verletzt. |
| 2026-12-22 | **F-010: Die App erinnert 28 Tage vor einer Prüfung** auf der Seite „Aufträge“, bis es einen Prüfauftrag gibt. | Die SPEC.md verlangt mindestens 14 Tage. So bleibt mehr Zeit, einen Termin zu finden. |
| 2026-12-22 | **Ohne bekannte letzte Prüfung ist die erste zum Vertragsbeginn fällig.** | So wird keine übersehen. |
| 2026-12-22 | **Die letzte Prüfung wird aus den erledigten Prüfaufträgen berechnet**, es zählt der letzte Einsatztag. Die Felder am Vertrag gelten nur für Prüfungen ohne Auftrag in der App. | Wird ein Auftrag wieder geöffnet, stimmt das Datum von selbst. |
| 2026-12-22 | **Prüfaufträge brauchen kein Angebot und bekommen keine Rechnung.** Kunde, Auftragsart und Kosten stehen fest. | Sie sind mit der Jahrespauschale bezahlt (R5). |
| 2026-12-22 | **Zusätzliche Felder am Auftrag, die nicht in der SPEC.md stehen:** `prueft_notlicht` und `prueft_stromkasten`. Jeder Vertrag umfasst beide Prüfungen. | Ein Auftrag kann eine oder beide Prüfungen abdecken. |
| 2026-12-22 | **F-011: Ein Prüfauftrag lässt sich erst mit Protokoll abschließen.** Es ist freier Text, alle im Einsatz schreiben am selben. | Die SPEC.md verlangt für jede Prüfung ein Protokoll, nennt aber keine festen Prüfpunkte. |
| 2026-12-22 | **Das Protokoll wird nicht überschrieben, wenn es inzwischen jemand geändert hat.** Die App warnt stattdessen. | Mehrere Monteure können gleichzeitig daran schreiben. |
| 2026-12-22 | **Jeder gemeldete Defekt wird sofort ein eigener offener Reparaturauftrag.** Die Kosten schätzt danach das Büro. | Monteure sehen keine Preise, und jede Reparatur lässt sich einzeln planen und abrechnen. |
| 2026-12-22 | **Das Prüfprotokoll gibt es als Druckansicht, sobald die Prüfung erledigt ist**, ohne Preise. | Der Kunde soll sehen, was gemacht wurde, und nur den fertigen Stand bekommen. |
| 2026-12-22 | **Zusätzliches Feld am Auftrag, das nicht in der SPEC.md steht:** `aus_pruefung_nr`. | So bleibt sichtbar, bei welcher Prüfung ein Defekt aufgefallen ist. |
| 2026-12-22 | **F-012: Entnehmen, übernehmen und zurückgeben trägt jeder für sich selbst ein.** Planung und Inhaber legen Werkzeug an und tragen auch für andere ein. | Jeder sieht sofort, wer was hat, ohne nachzufragen. |
| 2026-12-22 | **Kollegen geben Werkzeug direkt weiter**, ohne Umweg über die Werkstatt und ohne Zustimmung in der App. | So läuft es auf der Baustelle. Das Datum beginnt beim Übernehmen neu. |
| 2026-12-22 | **Tippen zwei gleichzeitig, bekommt es der Erste.** Der Zweite sieht, wer es jetzt hat. | Ein Werkzeug ist bei höchstens einer Person (R6). |
| 2026-12-22 | **Kein Verlauf, Löschen ist endgültig.** | Die SPEC.md sieht nur vor, wo das Werkzeug gerade ist und seit wann. |
| 2026-12-22 | **F-013: Anmeldung mit Name und Passwort**, ersetzt die Anmeldung ohne Passwort aus F-002. Der Inhaber vergibt ein Startpasswort, bei der ersten Anmeldung wählt jeder ein eigenes. | Nur so lässt sich die App vom Handy aus nutzen, ohne dass Fremde hineinkommen. E-Mails braucht es dafür nicht. |
| 2026-12-22 | **Jeden Namen gibt es nur einmal.** | Man meldet sich damit an. |
| 2026-12-22 | **Nach 5 falschen Passwörtern sind 5 Minuten Pause, eine Anmeldung gilt 30 Tage.** Ein neues Passwort oder ein entzogener Zugang meldet überall ab. | Bremst Ausprobieren, ohne dass sich Monteure täglich anmelden müssen. Ein verlorenes Handy lässt sich sofort aussperren. |
| 2026-12-22 | **Zusätzliche Tabellen, die nicht in der SPEC.md stehen:** `zugang` und `sitzung`. Passwörter stehen dort nur als Prüfwert. | Getrennt von `mitarbeiter`, damit sie nie mit auf eine Seite gelangen. |
| 2026-12-22 | **Wer geht, verliert den Zugang, bleibt aber in der Mitarbeiterliste.** | Seine Einsätze und Stunden gehören zu alten Aufträgen und Rechnungen. |
| 2026-12-22 | **Betrieb auf einem eigenen kleinen Server mit Docker**, davor Caddy für die Verschlüsselung. Anleitung in `docs/betrieb.md`. Kein eigenes Feature im Backlog, weil es Einrichtung ist und kein Ablauf in der App. | Die Datenbank ist eine Datei und braucht eine feste Festplatte. Dienste ohne eigene Festplatte scheiden deshalb aus. |
| 2026-12-22 | **Auf dem Server lässt sich die App nicht im Browser einrichten.** Den ersten Inhaber legt ein Befehl auf dem Server an. | Sonst würde der erste Besucher aus dem Internet Inhaber. |
| 2026-12-22 | **Jede Nacht eine geprüfte Sicherung, 30 Tage lang**, zusätzlich vor jeder Änderung an der Datenbank. | Ohne Sicherung wären bei einem Fehler alle Aufträge und Rechnungen weg. |
