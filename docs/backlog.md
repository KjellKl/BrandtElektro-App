# Backlog · Elektro Brandt & Söhne

Grundlage ist `SPEC.md`. Jedes Feature ist ein Ablauf, den eine Person in der App von Anfang bis Ende durchspielen kann. Datenmodell, Oberfläche, Rechte und Tests entstehen im jeweiligen Feature.

- **Phase 1 und 2** ergeben zusammen die v1 aus der SPEC.md: erst der Weg vom Auftrag bis zur Rechnung, dann die Sonderfälle der Abrechnung.
- **Phase 3** ist „Später“ aus der SPEC.md.
- **Status:** offen, in Arbeit, fertig

| ID | Name | Phase | Status | BR/Entitäten |
|---|---|---|---|---|
| F-001 | Auftrag für einen Kunden erfassen und wiederfinden | 1 | fertig | Kunde, Auftrag (R1) |
| F-002 | Einsatz planen und sehen, wer wann wo ist | 1 | fertig | BR1; Mitarbeiter, Einsatz, Auftrag (R2) |
| F-003 | Eigenen Einsatz als Monteur ansehen, Stunden und Material erfassen, Auftrag erledigen | 1 | fertig | Einsatz, Material, Materialverbrauch, Auftrag (R2, R3) |
| F-004 | Angebot erstellen, beide Unterschriften festhalten und Arbeit freigeben | 1 | offen | BR4; Angebot, Auftrag (R4) |
| F-005 | Erledigten Auftrag abrechnen | 1 | offen | Rechengrundlage; Rechnung, Auftrag, Einsatz, Materialverbrauch (R5) |
| F-006 | Notdienst abrechnen und Zuschlag im Einzelfall erlassen | 2 | offen | BR3 (W1); Einsatz, Rechnung |
| F-007 | Materialrabatt für Firmenkunden prüfen und gewähren | 2 | offen | BR2; Kunde, Materialverbrauch, Rechnung |
| F-008 | Offene Rechnungen verfolgen, mahnen und als bezahlt markieren | 2 | offen | BR5; Rechnung |
| F-009 | Wartungsvertrag abschließen und Jahrespauschale abrechnen | 3 | offen | Wartungsvertrag, Kunde, Rechnung (R7, R9) |
| F-010 | An fällige Prüfung erinnert werden und Prüftermin anlegen | 3 | offen | Wartungsvertrag, Auftrag (R8) |
| F-011 | Prüfung protokollieren und Defekt als Reparaturauftrag anlegen | 3 | offen | Wartungsvertrag, Auftrag (R8) |
| F-012 | Werkzeug entnehmen, finden und zurückgeben | 3 | offen | Werkzeug, Mitarbeiter (R6) |

## Vor dem jeweiligen Feature zu klären

- **F-004:** Woher weiß die App, dass ein Auftrag 1.500 € oder mehr kosten wird? Die SPEC.md hat dafür kein Attribut am Auftrag.
- **F-005:** Höhe des Stundensatzes und ob er sich nach Qualifikation unterscheidet. Annahme in der SPEC.md: einstellbar.
- **F-005:** Gilt der Einkaufspreis beim Verbauen oder beim Schreiben der Rechnung? Bisher speichert die App beim Verbrauch nur die Menge, wie in R3 vorgesehen.
- **F-006:** Ende des Notdienstes am Morgen und Feiertage. Annahme in der SPEC.md: 18 bis 7 Uhr, Feiertage wie Wochenende.
- **F-007:** Bezugsgröße der Grenze von 5.000 €. Annahme in der SPEC.md: Einkaufspreis.
- **F-009:** Abrechnung einmal pro Jahr ist noch mit Markus zu bestätigen.
