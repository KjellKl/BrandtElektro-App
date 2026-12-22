import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { db } from "./db";
import { leseNummer } from "./format";
import { findeMitarbeiter } from "./mitarbeiter";
import { darf, type Recht } from "./rechte";

// Anmeldung ohne Passwort, siehe docs/decisions.md. Vor dem Einsatz im Betrieb ersetzen.
const COOKIE = "mitarbeiter";

/** Die angemeldete Person oder null. */
export const angemeldet = cache(async () => {
  const nummer = leseNummer((await cookies()).get(COOKIE)?.value);
  return nummer ? findeMitarbeiter(db, nummer) : null;
});

export async function meldeAn(mitarbeiterNr: number) {
  (await cookies()).set(COOKIE, String(mitarbeiterNr), {
    httpOnly: true,
    sameSite: "lax",
    maxAge: 60 * 60 * 24 * 30,
  });
}

export async function meldeAb() {
  (await cookies()).delete(COOKIE);
}

/** Für Seiten: leitet um, wenn niemand angemeldet ist oder das Recht fehlt. */
export async function verlangeAnmeldung(recht?: Recht) {
  const person = await angemeldet();
  if (!person) redirect("/anmelden");
  if (recht && !darf(person.rolle, recht)) redirect("/kein-zugriff");
  return person;
}
