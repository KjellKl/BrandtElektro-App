-- AlterTable
ALTER TABLE "einsatz" ADD COLUMN "erfasst_am" DATETIME;

-- CreateTable
CREATE TABLE "material" (
    "material_nr" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "bezeichnung" TEXT NOT NULL,
    "einheit" TEXT NOT NULL,
    "einkaufspreis" INTEGER NOT NULL,
    "lagerbestand" REAL NOT NULL
);

-- CreateTable
CREATE TABLE "materialverbrauch" (
    "verbrauch_id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "menge" REAL NOT NULL,
    "erfasst_am" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "auftrag_nr" INTEGER NOT NULL,
    "material_nr" INTEGER NOT NULL,
    "erfasst_von" INTEGER NOT NULL,
    CONSTRAINT "materialverbrauch_auftrag_nr_fkey" FOREIGN KEY ("auftrag_nr") REFERENCES "auftrag" ("auftrag_nr") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "materialverbrauch_material_nr_fkey" FOREIGN KEY ("material_nr") REFERENCES "material" ("material_nr") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "materialverbrauch_erfasst_von_fkey" FOREIGN KEY ("erfasst_von") REFERENCES "mitarbeiter" ("mitarbeiter_nr") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX "materialverbrauch_auftrag_nr_idx" ON "materialverbrauch"("auftrag_nr");

-- CreateIndex
CREATE INDEX "materialverbrauch_material_nr_idx" ON "materialverbrauch"("material_nr");
