import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import type { Status } from "@/lib/auswahl";
import { formatTag, heute, tagAlsText } from "@/lib/format";

const STATUSFARBEN: Record<Status, string> = {
  offen: "bg-kupfer-hell text-kupfer-dunkel",
  eingeplant: "bg-blau-hell text-blau",
  erledigt: "bg-gruen-hell text-gruen",
  abgerechnet: "bg-stein-dunkel text-tinte-leise",
};

export function StatusBadge({ status }: { status: Status }) {
  return (
    <span
      className={`inline-block rounded-feld px-2 py-0.5 text-sm font-medium ${STATUSFARBEN[status]}`}
    >
      {status}
    </span>
  );
}

/** Fälligkeit, hervorgehoben, wenn der Tag vorbei und die Arbeit noch nicht erledigt ist. */
export function Faelligkeit({
  faelligAm,
  status,
}: {
  faelligAm: Date | null;
  status: Status;
}) {
  if (!faelligAm) return <span className="text-tinte-leise">keine Frist</span>;
  const ueberfaellig =
    (status === "offen" || status === "eingeplant") &&
    tagAlsText(faelligAm) < heute();
  if (!ueberfaellig) return formatTag(faelligAm);
  return (
    <span className="font-medium text-fehler">
      {formatTag(faelligAm)}
      <span className="block text-sm">überfällig</span>
    </span>
  );
}

export function Hinweis({
  Icon,
  titel,
  children,
}: {
  Icon: LucideIcon;
  titel: string;
  children: ReactNode;
}) {
  return (
    <div className="karte flex flex-col items-start gap-4 px-6 py-12 sm:px-10">
      <Icon aria-hidden className="size-8 text-kupfer" strokeWidth={1.5} />
      <h2 className="text-2xl font-semibold">{titel}</h2>
      <div className="max-w-prose space-y-5 text-tinte-leise">{children}</div>
    </div>
  );
}

export function Angabe({ name, children }: { name: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-sm text-tinte-leise">{name}</dt>
      <dd className="mt-0.5 tabular-nums">{children}</dd>
    </div>
  );
}
