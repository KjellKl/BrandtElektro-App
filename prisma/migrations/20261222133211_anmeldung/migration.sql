-- CreateTable
CREATE TABLE "zugang" (
    "mitarbeiter_nr" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "passwort_hash" TEXT NOT NULL,
    "startpasswort" BOOLEAN NOT NULL,
    "fehlversuche" INTEGER NOT NULL DEFAULT 0,
    "gesperrt_bis" DATETIME,
    CONSTRAINT "zugang_mitarbeiter_nr_fkey" FOREIGN KEY ("mitarbeiter_nr") REFERENCES "mitarbeiter" ("mitarbeiter_nr") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "sitzung" (
    "kennung" TEXT NOT NULL PRIMARY KEY,
    "gueltig_bis" DATETIME NOT NULL,
    "mitarbeiter_nr" INTEGER NOT NULL,
    CONSTRAINT "sitzung_mitarbeiter_nr_fkey" FOREIGN KEY ("mitarbeiter_nr") REFERENCES "mitarbeiter" ("mitarbeiter_nr") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "sitzung_mitarbeiter_nr_fkey" FOREIGN KEY ("mitarbeiter_nr") REFERENCES "zugang" ("mitarbeiter_nr") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX "sitzung_mitarbeiter_nr_idx" ON "sitzung"("mitarbeiter_nr");
