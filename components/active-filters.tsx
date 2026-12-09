import Link from "next/link";

export type ActiveFilter = { key: string; label: string; title?: string; href: string };

/** Frosted strip of the filters that are on. Renders nothing when the list is empty. */
export function ActiveFilterBar({
  chips,
  clearHref,
  sticky = true,
}: {
  chips: ActiveFilter[];
  clearHref: string;
  sticky?: boolean;
}) {
  if (!chips.length) return null;
  return (
    <div
      data-active-filters
      className={
        sticky
          ? "sticky top-0 z-20 mb-3 border-b border-foreground/10 bg-background/70 py-2 backdrop-blur-md"
          : "border-b border-foreground/10 py-2"
      }
    >
      <div className="flex flex-wrap items-center gap-1.5">
        {chips.map((chip) => (
          <Link
            key={chip.key}
            href={chip.href}
            title={chip.title}
            className="inline-flex items-center gap-1.5 rounded-full bg-background/60 px-2.5 py-1 text-xs ring-1 ring-foreground/10"
          >
            <span>{chip.label}</span>
            <span aria-hidden className="text-muted-foreground">×</span>
            <span className="sr-only">Remove {chip.label}</span>
          </Link>
        ))}
        <Link href={clearHref} className="rounded-full px-2.5 py-1 text-xs text-muted-foreground hover:bg-background/60">
          Clear all
        </Link>
      </div>
    </div>
  );
}
