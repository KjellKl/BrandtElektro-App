-- CreateTable
CREATE TABLE "mitarbeiter" (
    "mitarbeiter_nr" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "name" TEXT NOT NULL,
    "qualifikation" TEXT,
    "rolle" TEXT NOT NULL
);

-- CreateTable
CREATE TABLE "einsatz" (
    "einsatz_id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "datum" DATETIME NOT NULL,
    "beginn" TEXT NOT NULL,
    "stunden" REAL NOT NULL,
    "auftrag_nr" INTEGER NOT NULL,
    "mitarbeiter_nr" INTEGER NOT NULL,
    CONSTRAINT "einsatz_auftrag_nr_fkey" FOREIGN KEY ("auftrag_nr") REFERENCES "auftrag" ("auftrag_nr") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "einsatz_mitarbeiter_nr_fkey" FOREIGN KEY ("mitarbeiter_nr") REFERENCES "mitarbeiter" ("mitarbeiter_nr") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX "einsatz_auftrag_nr_idx" ON "einsatz"("auftrag_nr");

-- CreateIndex
CREATE INDEX "einsatz_mitarbeiter_nr_datum_idx" ON "einsatz"("mitarbeiter_nr", "datum");
