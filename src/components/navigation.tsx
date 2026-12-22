"use client";

import {
  CalendarDays,
  ClipboardList,
  HardHat,
  KeyRound,
  LogOut,
  Package,
  ReceiptText,
  Users,
  Wrench,
  Zap,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { abmelden } from "@/app/anmelden/aktionen";

type Person = {
  name: string;
  rolle: string;
  auftraege: boolean;
  material: boolean;
  mitarbeiter: boolean;
};

const PUNKTE = [
  { href: "/plan", name: "Plan", Icon: CalendarDays, sichtbar: () => true },
  { href: "/auftraege", name: "Aufträge", Icon: ClipboardList, sichtbar: (p: Person) => p.auftraege },
  { href: "/rechnungen", name: "Rechnungen", Icon: ReceiptText, sichtbar: (p: Person) => p.auftraege },
  { href: "/kunden", name: "Kunden", Icon: Users, sichtbar: (p: Person) => p.auftraege },
  { href: "/material", name: "Material", Icon: Package, sichtbar: (p: Person) => p.material },
  { href: "/werkzeug", name: "Werkzeug", Icon: Wrench, sichtbar: () => true },
  { href: "/mitarbeiter", name: "Mitarbeiter", Icon: HardHat, sichtbar: (p: Person) => p.mitarbeiter },
];

export function Navigation({ person }: { person: Person | null }) {
  const pfad = usePathname();
  return (
    <header className="print:hidden flex flex-wrap items-center justify-between gap-x-4 gap-y-3 bg-tinte px-4 py-3 text-white md:sticky md:top-0 md:h-dvh md:flex-col md:flex-nowrap md:items-stretch md:justify-start md:gap-10 md:py-8">
      <Link
        href="/plan"
        className="flex items-center gap-2.5 rounded-feld font-titel text-lg leading-tight font-semibold md:px-3"
      >
        <Zap aria-hidden className="size-5 shrink-0 fill-kupfer text-kupfer" />
        Brandt & Söhne
      </Link>
      {person && (
        <>
          <nav
            aria-label="Hauptmenü"
            className="order-last flex w-full flex-wrap gap-0.5 min-[26rem]:gap-1 md:order-none md:flex-col"
          >
            {PUNKTE.filter(({ sichtbar }) => sichtbar(person)).map(
              ({ href, name, Icon }) => {
                const aktiv =
                  pfad === href ||
                  pfad.startsWith(`${href}/`) ||
                  (href === "/plan" && pfad.startsWith("/einsatz/")) ||
                  (href === "/kunden" && pfad.startsWith("/vertraege/"));
                return (
                  <Link
                    key={href}
                    href={href}
                    aria-current={aktiv ? "page" : undefined}
                    className={`flex min-h-11 items-center gap-2.5 rounded-feld px-1.5 text-sm font-medium transition-colors min-[26rem]:px-2.5 md:px-3 md:text-base ${
                      aktiv ? "bg-kupfer text-white" : "text-stein hover:bg-white/10"
                    }`}
                  >
                    <Icon aria-hidden className="hidden size-5 shrink-0 sm:block" />
                    {name}
                  </Link>
                );
              },
            )}
          </nav>
          <div className="flex min-w-0 items-center gap-2 md:mt-auto md:justify-between md:pl-3">
            <Link
              href="/passwort"
              title="Passwort ändern"
              className="hidden min-w-0 rounded-feld text-sm leading-snug hover:underline min-[24rem]:block"
            >
              <span className="block truncate font-medium">{person.name}</span>
              <span className="text-stein-dunkel">{person.rolle}</span>
            </Link>
            <Link
              href="/passwort"
              aria-label="Passwort ändern"
              className="flex size-11 items-center justify-center rounded-feld text-stein transition-colors hover:bg-white/10 min-[24rem]:hidden"
            >
              <KeyRound aria-hidden className="size-5" />
            </Link>
            <form action={abmelden}>
              <button
                type="submit"
                aria-label="Abmelden"
                title="Abmelden"
                className="flex size-11 items-center justify-center rounded-feld text-stein transition-colors hover:bg-white/10"
              >
                <LogOut aria-hidden className="size-5" />
              </button>
            </form>
          </div>
        </>
      )}
    </header>
  );
}
