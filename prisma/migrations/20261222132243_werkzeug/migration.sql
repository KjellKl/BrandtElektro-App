-- CreateTable
CREATE TABLE "werkzeug" (
    "werkzeug_nr" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "bezeichnung" TEXT NOT NULL,
    "standort" TEXT NOT NULL DEFAULT 'Werkstatt',
    "entnommen_am" DATETIME,
    "mitarbeiter_nr" INTEGER,
    CONSTRAINT "werkzeug_mitarbeiter_nr_fkey" FOREIGN KEY ("mitarbeiter_nr") REFERENCES "mitarbeiter" ("mitarbeiter_nr") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX "werkzeug_mitarbeiter_nr_idx" ON "werkzeug"("mitarbeiter_nr");
