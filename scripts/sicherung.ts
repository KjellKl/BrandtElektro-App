// Sichert die Datenbank in den Ordner aus SICHERUNGEN. Läuft auf dem Server, siehe compose.yaml.
//   taeglich    prüft jede Viertelstunde, ob die Sicherung von heute schon da ist
//   vor-update  einmal, bevor eine neue Version die Datenbank ändert
//   (nichts)    einmal jetzt
import { verbinde } from "../src/lib/db";
import { raeumeAuf, sichere } from "../src/lib/sicherung";

const ordner = process.env.SICHERUNGEN ?? "./sicherungen";
const auftrag = process.argv[2];

async function einmal() {
  const db = verbinde();
  try {
    const name = await sichere(
      db,
      ordner,
      new Date(),
      auftrag === "vor-update" ? "vor-update" : "brandt",
    );
    if (name) {
      console.log(`Gesichert: ${name}`);
      // Aufgeräumt wird nur nach einer gelungenen Sicherung.
      for (const alt of await raeumeAuf(ordner)) console.log(`Gelöscht: ${alt}`);
    } else if (auftrag !== "taeglich") {
      console.log("Die Sicherung von heute gibt es schon.");
    }
  } finally {
    await db.$disconnect();
  }
}

async function main() {
  if (auftrag !== "taeglich") return einmal();
  for (;;) {
    await einmal().catch((fehler) => console.error("SICHERUNG FEHLGESCHLAGEN:", fehler));
    await new Promise((weiter) => setTimeout(weiter, 15 * 60_000));
  }
}

main().catch((fehler) => {
  console.error("SICHERUNG FEHLGESCHLAGEN:", fehler);
  process.exit(1);
});
