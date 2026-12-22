-- CreateTable
CREATE TABLE "wartungsvertrag" (
    "vertrag_nr" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "jahrespauschale" INTEGER NOT NULL,
    "beginn" DATETIME NOT NULL,
    "ende" DATETIME,
    "abrechnung_ab" DATETIME NOT NULL,
    "letzte_pruefung_notlicht" DATETIME,
    "letzte_pruefung_stromkasten" DATETIME,
    "kunden_nr" INTEGER NOT NULL,
    CONSTRAINT "wartungsvertrag_kunden_nr_fkey" FOREIGN KEY ("kunden_nr") REFERENCES "kunde" ("kunden_nr") ON DELETE RESTRICT ON UPDATE CASCADE
);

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
    "auftrag_nr" INTEGER,
    "vertrag_nr" INTEGER,
    "vertragsjahr" DATETIME,
    CONSTRAINT "rechnung_auftrag_nr_fkey" FOREIGN KEY ("auftrag_nr") REFERENCES "auftrag" ("auftrag_nr") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "rechnung_vertrag_nr_fkey" FOREIGN KEY ("vertrag_nr") REFERENCES "wartungsvertrag" ("vertrag_nr") ON DELETE RESTRICT ON UPDATE CASCADE
);
INSERT INTO "new_rechnung" ("anwalt_am", "auftrag_nr", "betrag", "bezahlt_am", "faellig_am", "kundenadresse", "kundenname", "mahnung1_am", "mahnung2_am", "rabatt_gewaehrt", "rechnungs_nr", "rechnungsdatum", "status") SELECT "anwalt_am", "auftrag_nr", "betrag", "bezahlt_am", "faellig_am", "kundenadresse", "kundenname", "mahnung1_am", "mahnung2_am", "rabatt_gewaehrt", "rechnungs_nr", "rechnungsdatum", "status" FROM "rechnung";
DROP TABLE "rechnung";
ALTER TABLE "new_rechnung" RENAME TO "rechnung";
CREATE UNIQUE INDEX "rechnung_auftrag_nr_key" ON "rechnung"("auftrag_nr");
CREATE UNIQUE INDEX "rechnung_vertrag_nr_vertragsjahr_key" ON "rechnung"("vertrag_nr", "vertragsjahr");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateIndex
CREATE INDEX "wartungsvertrag_kunden_nr_idx" ON "wartungsvertrag"("kunden_nr");
