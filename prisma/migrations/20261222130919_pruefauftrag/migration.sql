-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_auftrag" (
    "auftrag_nr" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "auftragsart" TEXT NOT NULL,
    "beschreibung" TEXT NOT NULL,
    "eingegangen_am" DATETIME NOT NULL,
    "faellig_am" DATETIME,
    "termin" DATETIME,
    "protokoll" TEXT,
    "status" TEXT NOT NULL DEFAULT 'offen',
    "geschaetzte_kosten" INTEGER,
    "rabatt_entscheidung" BOOLEAN,
    "kunden_nr" INTEGER NOT NULL,
    "vertrag_nr" INTEGER,
    "prueft_notlicht" BOOLEAN NOT NULL DEFAULT false,
    "prueft_stromkasten" BOOLEAN NOT NULL DEFAULT false,
    CONSTRAINT "auftrag_kunden_nr_fkey" FOREIGN KEY ("kunden_nr") REFERENCES "kunde" ("kunden_nr") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "auftrag_vertrag_nr_fkey" FOREIGN KEY ("vertrag_nr") REFERENCES "wartungsvertrag" ("vertrag_nr") ON DELETE RESTRICT ON UPDATE CASCADE
);
INSERT INTO "new_auftrag" ("auftrag_nr", "auftragsart", "beschreibung", "eingegangen_am", "faellig_am", "geschaetzte_kosten", "kunden_nr", "protokoll", "rabatt_entscheidung", "status", "termin") SELECT "auftrag_nr", "auftragsart", "beschreibung", "eingegangen_am", "faellig_am", "geschaetzte_kosten", "kunden_nr", "protokoll", "rabatt_entscheidung", "status", "termin" FROM "auftrag";
DROP TABLE "auftrag";
ALTER TABLE "new_auftrag" RENAME TO "auftrag";
CREATE INDEX "auftrag_kunden_nr_idx" ON "auftrag"("kunden_nr");
CREATE INDEX "auftrag_vertrag_nr_idx" ON "auftrag"("vertrag_nr");
CREATE INDEX "auftrag_status_idx" ON "auftrag"("status");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
