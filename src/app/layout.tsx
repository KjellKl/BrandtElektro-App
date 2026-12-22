import type { Metadata } from "next";
import { Bricolage_Grotesque, IBM_Plex_Sans } from "next/font/google";
import { Navigation } from "@/components/navigation";
import { rollenname } from "@/lib/auswahl";
import { darf } from "@/lib/rechte";
import { angemeldet } from "@/lib/sitzung";
import "./globals.css";

const bricolage = Bricolage_Grotesque({
  variable: "--font-bricolage",
  subsets: ["latin"],
});
const plex = IBM_Plex_Sans({
  variable: "--font-plex",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
});

export const metadata: Metadata = {
  title: { default: "Brandt & Söhne", template: "%s · Brandt & Söhne" },
  description: "Aufträge und Einsätze von Elektro Brandt & Söhne",
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const person = await angemeldet();
  return (
    <html lang="de" className={`${bricolage.variable} ${plex.variable}`}>
      <body className="min-h-dvh md:grid md:grid-cols-[14rem_1fr] print:block print:bg-white">
        <Navigation
          person={
            person && {
              name: person.name,
              rolle: rollenname(person.rolle),
              auftraege: darf(person.rolle, "auftraege"),
              material: darf(person.rolle, "material"),
              mitarbeiter: darf(person.rolle, "mitarbeiter"),
            }
          }
        />
        <main className="mx-auto w-full max-w-6xl min-w-0 px-4 py-8 sm:px-8 md:py-12 print:max-w-none print:p-0">
          {children}
        </main>
      </body>
    </html>
  );
}
