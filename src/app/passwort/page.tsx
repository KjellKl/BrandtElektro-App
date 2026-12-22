import { CircleCheck } from "lucide-react";
import type { Metadata } from "next";
import { abmelden } from "@/app/anmelden/aktionen";
import { Passwortformular } from "@/components/anmeldeformular";
import { verlangeSitzung } from "@/lib/sitzung";

export const metadata: Metadata = { title: "Passwort" };

export default async function PasswortSeite({ searchParams }: PageProps<"/passwort">) {
  const { person, startpasswort } = await verlangeSitzung();
  const gespeichert = Boolean((await searchParams).gespeichert);
  return (
    <div className="mx-auto max-w-2xl">
      {gespeichert && (
        <p
          role="status"
          className="mb-8 flex items-center gap-2.5 rounded-karte bg-gruen-hell px-5 py-4 font-medium text-gruen"
        >
          <CircleCheck aria-hidden className="size-5 shrink-0" />
          Passwort geändert. Auf anderen Geräten musst du dich neu anmelden.
        </p>
      )}
      <h1 className="titel mb-4">
        {startpasswort ? "Wähl dein eigenes Passwort" : "Passwort ändern"}
      </h1>
      <p className="mb-8 text-lg">
        {startpasswort
          ? `Hallo ${person.name}, dein Startpasswort gilt nur für die erste Anmeldung.`
          : `Angemeldet als ${person.name}.`}
      </p>
      <Passwortformular name={person.name} erstes={startpasswort} />
      {startpasswort && (
        <form action={abmelden} className="mt-6">
          <button type="submit" className="textlink min-h-11">
            Das bin ich nicht, abmelden
          </button>
        </form>
      )}
    </div>
  );
}
