import { MapPinOff } from "lucide-react";
import Link from "next/link";
import { Hinweis } from "@/components/anzeige";

export default function NichtGefunden() {
  return (
    <Hinweis Icon={MapPinOff} titel="Hier ist nichts">
      <p>Diese Nummer oder Seite gibt es nicht. Vielleicht hat sich ein Tippfehler eingeschlichen.</p>
      <Link href="/auftraege" className="textlink">
        Zu den Aufträgen
      </Link>
    </Hinweis>
  );
}
