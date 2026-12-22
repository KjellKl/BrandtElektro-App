-- CreateTable
CREATE TABLE "stundensatz" (
    "qualifikation" TEXT NOT NULL PRIMARY KEY,
    "betrag" INTEGER NOT NULL
);

-- CreateTable
CREATE TABLE "rechnung" (
    "rechnungs_nr" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "rechnungsdatum" DATETIME NOT NULL,
    "faellig_am" DATETIME NOT NULL,
    "betrag" INTEGER NOT NULL,
    "kundenname" TEXT NOT NULL,
    "kundenadresse" TEXT NOT NULL,
    "auftrag_nr" INTEGER NOT NULL,
    CONSTRAINT "rechnung_auftrag_nr_fkey" FOREIGN KEY ("auftrag_nr") REFERENCES "auftrag" ("auftrag_nr") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "rechnungsposition" (
    "position_id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "art" TEXT NOT NULL,
    "bezeichnung" TEXT NOT NULL,
    "menge" REAL NOT NULL,
    "einheit" TEXT NOT NULL,
    "einzelpreis" INTEGER,
    "betrag" INTEGER NOT NULL,
    "rechnungs_nr" INTEGER NOT NULL,
    CONSTRAINT "rechnungsposition_rechnungs_nr_fkey" FOREIGN KEY ("rechnungs_nr") REFERENCES "rechnung" ("rechnungs_nr") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_materialverbrauch" (
    "verbrauch_id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "menge" REAL NOT NULL,
    "erfasst_am" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "einkaufspreis" INTEGER NOT NULL,
    "auftrag_nr" INTEGER NOT NULL,
    "material_nr" INTEGER NOT NULL,
    "erfasst_von" INTEGER NOT NULL,
    CONSTRAINT "materialverbrauch_auftrag_nr_fkey" FOREIGN KEY ("auftrag_nr") REFERENCES "auftrag" ("auftrag_nr") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "materialverbrauch_material_nr_fkey" FOREIGN KEY ("material_nr") REFERENCES "material" ("material_nr") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "materialverbrauch_erfasst_von_fkey" FOREIGN KEY ("erfasst_von") REFERENCES "mitarbeiter" ("mitarbeiter_nr") ON DELETE RESTRICT ON UPDATE CASCADE
);
-- Von Hand ergänzt: Schon erfasstes Material bekommt den heutigen Einkaufspreis, der frühere ist nicht bekannt.
INSERT INTO "new_materialverbrauch" ("auftrag_nr", "erfasst_am", "erfasst_von", "material_nr", "menge", "verbrauch_id", "einkaufspreis") SELECT v."auftrag_nr", v."erfasst_am", v."erfasst_von", v."material_nr", v."menge", v."verbrauch_id", m."einkaufspreis" FROM "materialverbrauch" v JOIN "material" m ON m."material_nr" = v."material_nr";
DROP TABLE "materialverbrauch";
ALTER TABLE "new_materialverbrauch" RENAME TO "materialverbrauch";
CREATE INDEX "materialverbrauch_auftrag_nr_idx" ON "materialverbrauch"("auftrag_nr");
CREATE INDEX "materialverbrauch_material_nr_idx" ON "materialverbrauch"("material_nr");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateIndex
CREATE UNIQUE INDEX "rechnung_auftrag_nr_key" ON "rechnung"("auftrag_nr");

-- CreateIndex
CREATE INDEX "rechnungsposition_rechnungs_nr_idx" ON "rechnungsposition"("rechnungs_nr");
