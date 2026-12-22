import { ChevronLeft } from "lucide-react";
import Link from "next/link";

export function Zurueck({ href, text }: { href: string; text: string }) {
  return (
    <Link
      href={href}
      className="inline-flex min-h-11 items-center gap-1 font-medium text-kupfer-dunkel hover:underline"
    >
      <ChevronLeft aria-hidden className="size-5" />
      {text}
    </Link>
  );
}
