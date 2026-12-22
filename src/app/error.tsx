"use client";

import { TriangleAlert } from "lucide-react";
import { useEffect } from "react";
import { Hinweis } from "@/components/anzeige";

export default function Fehlerseite({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  useEffect(() => console.error(error), [error]);
  return (
    <Hinweis Icon={TriangleAlert} titel="Die Seite konnte nicht geladen werden">
      <p>Gespeicherte Aufträge sind davon nicht betroffen.</p>
      <button type="button" onClick={() => retry()} className="knopf knopf-haupt">
        Noch einmal versuchen
      </button>
    </Hinweis>
  );
}
