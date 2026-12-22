import { randomBytes, randomInt, scrypt, timingSafeEqual } from "node:crypto";
import { normalerName } from "./name";

// Passwörter stehen nie im Klartext in der Datenbank, nur als scrypt-Prüfwert mit eigenem Salz.

const STAERKE = { N: 2 ** 15, r: 8, p: 3 };
const LAENGE = 32;

function berechne(passwort: string, salz: Buffer, { N, r, p } = STAERKE) {
  return new Promise<Buffer>((fertig, fehler) =>
    // Gleiche Zeichen können je nach Gerät verschieden kodiert sein, z. B. „ü“.
    scrypt(passwort.normalize("NFKC"), salz, LAENGE, { N, r, p, maxmem: 256 * N * r }, (problem, wert) =>
      problem ? fehler(problem) : fertig(wert),
    ),
  );
}

export async function hashePasswort(passwort: string) {
  const salz = randomBytes(16);
  const wert = await berechne(passwort, salz);
  const { N, r, p } = STAERKE;
  return ["scrypt", N, r, p, salz.toString("base64"), wert.toString("base64")].join("$");
}

export async function passtPasswort(passwort: string, hash: string) {
  const [, N, r, p, salz, wert] = hash.split("$");
  const erwartet = Buffer.from(wert, "base64");
  const berechnet = await berechne(passwort, Buffer.from(salz, "base64"), {
    N: Number(N),
    r: Number(r),
    p: Number(p),
  });
  return timingSafeEqual(berechnet, erwartet);
}

const MINDESTLAENGE = 10;
const ZU_LEICHT = ["passwort", "password", "12345", "qwertz", "brandt"];

/** Warum ein neues Passwort nicht geht, oder null. */
export function passwortproblem(passwort: string, name: string): string | null {
  if (passwort.length < MINDESTLAENGE) {
    return `Bitte mindestens ${MINDESTLAENGE} Zeichen, z. B. drei Wörter hintereinander.`;
  }
  if (passwort.length > 200) return "Bitte höchstens 200 Zeichen eingeben.";
  const klein = passwort.toLocaleLowerCase("de-DE");
  const teile = normalerName(name).split(" ").filter((teil) => teil.length >= 3);
  if ([...ZU_LEICHT, ...teile].some((teil) => klein.includes(teil))) {
    return "Das ist zu leicht zu erraten. Nimm weder Namen noch „Passwort“ oder „12345“.";
  }
  if (new Set(klein).size < 5) return "Bitte mehr verschiedene Zeichen verwenden.";
  return null;
}

/** Zufälliges Startpasswort ohne leicht verwechselbare Zeichen, z. B. „kmtx-7rwp-h3vn“. */
export function zufallspasswort() {
  const zeichen = "abcdefghjkmnpqrstuvwxyz23456789";
  const block = () =>
    Array.from({ length: 4 }, () => zeichen[randomInt(zeichen.length)]).join("");
  return [block(), block(), block()].join("-");
}
