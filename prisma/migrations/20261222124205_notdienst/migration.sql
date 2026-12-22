-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_einsatz" (
    "einsatz_id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "datum" DATETIME NOT NULL,
    "beginn" TEXT NOT NULL,
    "stunden" REAL NOT NULL,
    "erfasst_am" DATETIME,
    "zuschlag_erlassen" BOOLEAN NOT NULL DEFAULT false,
    "auftrag_nr" INTEGER NOT NULL,
    "mitarbeiter_nr" INTEGER NOT NULL,
    CONSTRAINT "einsatz_auftrag_nr_fkey" FOREIGN KEY ("auftrag_nr") REFERENCES "auftrag" ("auftrag_nr") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "einsatz_mitarbeiter_nr_fkey" FOREIGN KEY ("mitarbeiter_nr") REFERENCES "mitarbeiter" ("mitarbeiter_nr") ON DELETE RESTRICT ON UPDATE CASCADE
);
INSERT INTO "new_einsatz" ("auftrag_nr", "beginn", "datum", "einsatz_id", "erfasst_am", "mitarbeiter_nr", "stunden") SELECT "auftrag_nr", "beginn", "datum", "einsatz_id", "erfasst_am", "mitarbeiter_nr", "stunden" FROM "einsatz";
DROP TABLE "einsatz";
ALTER TABLE "new_einsatz" RENAME TO "einsatz";
CREATE INDEX "einsatz_auftrag_nr_idx" ON "einsatz"("auftrag_nr");
CREATE INDEX "einsatz_mitarbeiter_nr_datum_idx" ON "einsatz"("mitarbeiter_nr", "datum");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
