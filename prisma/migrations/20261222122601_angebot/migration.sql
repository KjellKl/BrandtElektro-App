-- AlterTable
ALTER TABLE "auftrag" ADD COLUMN "geschaetzte_kosten" INTEGER;

-- CreateTable
CREATE TABLE "angebot" (
    "angebot_nr" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "betrag" INTEGER NOT NULL,
    "erstellt_am" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "unterschrieben_kunde" BOOLEAN NOT NULL DEFAULT false,
    "unterschrieben_inhaber" BOOLEAN NOT NULL DEFAULT false,
    "auftrag_nr" INTEGER NOT NULL,
    CONSTRAINT "angebot_auftrag_nr_fkey" FOREIGN KEY ("auftrag_nr") REFERENCES "auftrag" ("auftrag_nr") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "angebot_auftrag_nr_key" ON "angebot"("auftrag_nr");
