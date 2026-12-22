-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_rechnung" (
    "rechnungs_nr" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "rechnungsdatum" DATETIME NOT NULL,
    "faellig_am" DATETIME NOT NULL,
    "betrag" INTEGER NOT NULL,
    "kundenname" TEXT NOT NULL,
    "kundenadresse" TEXT NOT NULL,
    "rabatt_gewaehrt" BOOLEAN NOT NULL DEFAULT false,
    "status" TEXT NOT NULL DEFAULT 'offen',
    "mahnung1_am" DATETIME,
    "mahnung2_am" DATETIME,
    "anwalt_am" DATETIME,
    "bezahlt_am" DATETIME,
    "auftrag_nr" INTEGER NOT NULL,
    CONSTRAINT "rechnung_auftrag_nr_fkey" FOREIGN KEY ("auftrag_nr") REFERENCES "auftrag" ("auftrag_nr") ON DELETE RESTRICT ON UPDATE CASCADE
);
INSERT INTO "new_rechnung" ("auftrag_nr", "betrag", "faellig_am", "kundenadresse", "kundenname", "rabatt_gewaehrt", "rechnungs_nr", "rechnungsdatum") SELECT "auftrag_nr", "betrag", "faellig_am", "kundenadresse", "kundenname", "rabatt_gewaehrt", "rechnungs_nr", "rechnungsdatum" FROM "rechnung";
DROP TABLE "rechnung";
ALTER TABLE "new_rechnung" RENAME TO "rechnung";
CREATE UNIQUE INDEX "rechnung_auftrag_nr_key" ON "rechnung"("auftrag_nr");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
