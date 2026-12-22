-- CreateTable
CREATE TABLE "kunde" (
    "kunden_nr" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "name" TEXT NOT NULL,
    "adresse" TEXT NOT NULL,
    "kundentyp" TEXT NOT NULL,
    "stammkunde" BOOLEAN NOT NULL DEFAULT false,
    "kunde_seit" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "auftrag" (
    "auftrag_nr" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "auftragsart" TEXT NOT NULL,
    "beschreibung" TEXT NOT NULL,
    "eingegangen_am" DATETIME NOT NULL,
    "faellig_am" DATETIME,
    "termin" DATETIME,
    "protokoll" TEXT,
    "status" TEXT NOT NULL DEFAULT 'offen',
    "kunden_nr" INTEGER NOT NULL,
    CONSTRAINT "auftrag_kunden_nr_fkey" FOREIGN KEY ("kunden_nr") REFERENCES "kunde" ("kunden_nr") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX "auftrag_kunden_nr_idx" ON "auftrag"("kunden_nr");

-- CreateIndex
CREATE INDEX "auftrag_status_idx" ON "auftrag"("status");
