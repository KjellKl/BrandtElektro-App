import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { beendeSitzung, eroeffneSitzung, findeSitzung, SITZUNG_TAGE } from "./anmeldung";
import { db } from "./db";
import { darf, type Recht } from "./rechte";

const COOKIE = "sitzung";

const sitzung = cache(async () => {
  const token = (await cookies()).get(COOKIE)?.value;
  return token ? findeSitzung(db, token) : null;
});

/** Die angemeldete Person oder null. Wer noch sein Startpasswort hat, zählt nicht als angemeldet. */
export const angemeldet = cache(async () => {
  const aktuell = await sitzung();
  return aktuell && !aktuell.startpasswort ? aktuell.person : null;
});

export async function meldeAn(mitarbeiterNr: number) {
  const token = await eroeffneSitzung(db, mitarbeiterNr);
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    // Auf dem Server nur verschlüsselt übertragen. Auf dem eigenen Rechner gibt es kein HTTPS.
    secure: (await headers()).get("x-forwarded-proto") === "https",
    maxAge: 60 * 60 * 24 * SITZUNG_TAGE,
  });
}

export async function meldeAb() {
  const speicher = await cookies();
  const token = speicher.get(COOKIE)?.value;
  if (token) await beendeSitzung(db, token);
  speicher.delete(COOKIE);
}

/** Nur für die Passwortseite: gilt auch mit Startpasswort. */
export async function verlangeSitzung() {
  return (await sitzung()) ?? redirect("/anmelden");
}

/** Für Seiten: leitet um, wenn niemand angemeldet ist oder das Recht fehlt. */
export async function verlangeAnmeldung(recht?: Recht) {
  const { person, startpasswort } = await verlangeSitzung();
  if (startpasswort) redirect("/passwort");
  if (recht && !darf(person.rolle, recht)) redirect("/kein-zugriff");
  return person;
}
