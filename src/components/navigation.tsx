"use client";

import { ClipboardList, Users, Zap } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

const PUNKTE = [
  { href: "/auftraege", name: "Aufträge", Icon: ClipboardList },
  { href: "/kunden", name: "Kunden", Icon: Users },
];

export function Navigation() {
  const pfad = usePathname();
  return (
    <header className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 bg-tinte px-4 py-3 text-white md:sticky md:top-0 md:h-dvh md:flex-col md:flex-nowrap md:items-stretch md:justify-start md:gap-10 md:px-4 md:py-8">
      <Link
        href="/auftraege"
        className="flex items-center gap-2.5 rounded-feld font-titel text-lg leading-tight font-semibold md:px-3"
      >
        <Zap aria-hidden className="size-5 shrink-0 fill-kupfer text-kupfer" />
        Brandt & Söhne
      </Link>
      <nav aria-label="Hauptmenü" className="flex gap-1 md:flex-col">
        {PUNKTE.map(({ href, name, Icon }) => {
          const aktiv = pfad === href || pfad.startsWith(`${href}/`);
          return (
            <Link
              key={href}
              href={href}
              aria-current={aktiv ? "page" : undefined}
              className={`flex min-h-11 items-center gap-2.5 rounded-feld px-3 font-medium transition-colors ${
                aktiv ? "bg-kupfer text-white" : "text-stein hover:bg-white/10"
              }`}
            >
              <Icon aria-hidden className="size-5" />
              {name}
            </Link>
          );
        })}
      </nav>
    </header>
  );
}
