import type { Metadata } from "next";
import { Bricolage_Grotesque, IBM_Plex_Sans } from "next/font/google";
import { Navigation } from "@/components/navigation";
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
  description: "Aufträge und Kunden von Elektro Brandt & Söhne",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="de" className={`${bricolage.variable} ${plex.variable}`}>
      <body className="min-h-dvh md:grid md:grid-cols-[14rem_1fr]">
        <Navigation />
        <main className="mx-auto w-full max-w-6xl min-w-0 px-4 py-8 sm:px-8 md:py-12">
          {children}
        </main>
      </body>
    </html>
  );
}
