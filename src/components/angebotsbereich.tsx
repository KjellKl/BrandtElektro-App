import { Printer } from "lucide-react";
import Link from "next/link";
import {
  FREIGABETEXTE,
  istAngebotOffen,
  pruefeFreigabe,
} from "@/lib/angebotsregel";
import type { findeAuftrag } from "@/lib/auftraege";
import type { Rolle } from "@/lib/auswahl";
import { formatAngebotNr, formatEuro, formatMoment } from "@/lib/format";
import { darf } from "@/lib/rechte";
import { Betragsformular, BetragAendern, Unterschrift } from "./angebot";
import { Angabe } from "./anzeige";

type Auftrag = NonNullable<Awaited<ReturnType<typeof findeAuftrag>>>;

/** Angebot im Auftragsdetail: erstellen, unterschreiben und sehen, was zur Freigabe fehlt. */
export function Angebotsbereich({
  auftrag,
  rolle,
}: {
  auftrag: Auftrag;
  rolle: Rolle;
}) {
  const { angebot, auftragNr, geschaetzteKosten } = auftrag;
  const offen = istAngebotOffen(auftrag.status);
  if (!offen && !angebot) return null;
  const freigabe = pruefeFreigabe(auftrag);

  return (
    <section className="mt-10">
      <div className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-2">
        <h2 className="text-2xl font-semibold">Angebot</h2>
        {offen && (
          <span
            className={`rounded-feld px-2 py-0.5 text-sm font-medium ${freigabe === "frei" ? "bg-gruen-hell text-gruen" : "bg-fehler-hell text-fehler"}`}
          >
            {freigabe === "frei" ? "Arbeit freigegeben" : FREIGABETEXTE[freigabe]}
          </span>
        )}
      </div>
      <div className="karte space-y-6 p-5 sm:p-8">
        {!angebot ? (
          <>
            <p className="max-w-prose text-tinte-leise">
              {freigabe === "schaetzung" ? (
                <>
                  Trag zuerst{" "}
                  <Link href={`/auftraege/${auftragNr}/bearbeiten`} className="textlink">
                    die geschätzten Kosten
                  </Link>{" "}
                  ein. Ab 1.500 € braucht der Auftrag ein Angebot.
                </>
              ) : freigabe === "frei" ? (
                "Unter 1.500 € geht es auch ohne Angebot. Du kannst trotzdem eins erstellen."
              ) : (
                "Ab 1.500 € müssen Kunde und Inhaber ein Angebot unterschreiben, bevor die Arbeit beginnt."
              )}
            </p>
            <Betragsformular auftragNr={auftragNr} betrag={geschaetzteKosten} neu />
          </>
        ) : (
          <>
            <dl className="grid gap-5 sm:grid-cols-3">
              <Angabe name="Betrag">
                <span className="text-2xl font-semibold">{formatEuro(angebot.betrag)}</span>
              </Angabe>
              <Angabe name="Nummer">{formatAngebotNr(angebot.angebotNr)}</Angabe>
              <Angabe name="Erstellt am">{formatMoment(angebot.erstelltAm)}</Angabe>
            </dl>
            <ul className="divide-y divide-linie border-y border-linie">
              <Unterschrift
                auftragNr={auftragNr}
                wer="kunde"
                betrag={angebot.betrag}
                unterschrieben={angebot.unterschriebenKunde}
                erlaubt={offen}
              />
              <Unterschrift
                auftragNr={auftragNr}
                wer="inhaber"
                betrag={angebot.betrag}
                unterschrieben={angebot.unterschriebenInhaber}
                erlaubt={offen && darf(rolle, "unterschreiben")}
              />
            </ul>
            <div className="flex flex-wrap gap-3">
              <Link href={`/auftraege/${auftragNr}/angebot`} className="knopf knopf-neben">
                <Printer aria-hidden className="size-5" />
                Ansehen und drucken
              </Link>
              {offen && (
                <BetragAendern
                  auftragNr={auftragNr}
                  betrag={angebot.betrag}
                  unterschrieben={
                    angebot.unterschriebenKunde || angebot.unterschriebenInhaber
                  }
                />
              )}
            </div>
          </>
        )}
      </div>
    </section>
  );
}
