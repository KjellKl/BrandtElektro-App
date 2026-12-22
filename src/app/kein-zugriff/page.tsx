import { Lock } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Hinweis } from "@/components/anzeige";

export const metadata: Metadata = { title: "Kein Zugriff" };

export default function KeinZugriffSeite() {
  return (
    <Hinweis Icon={Lock} titel="Dieser Bereich ist für dich gesperrt">
      <p>Deine Rolle hat hier keinen Zugriff. Wenn du ihn brauchst, sprich den Inhaber an.</p>
      <Link href="/plan" className="textlink">
        Zum Plan
      </Link>
    </Hinweis>
  );
}
