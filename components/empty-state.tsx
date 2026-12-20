import type { ReactNode } from "react";

function PlaceholderCard({ className }: { className: string }) {
  return (
    <div className={`bg-ws-static-container border-ws-static-subtle shadow-ws-low rounded-ws-container-md flex w-24 shrink-0 flex-col gap-ws-3 border p-ws-4 ${className}`}>
      <div className="bg-ws-static-background rounded-ws-control-sm h-ws-14 w-full" />
      <div className="bg-ws-static-background h-ws-3 w-full rounded-full" />
      <div className="bg-ws-static-background h-ws-3 w-4/5 rounded-full" />
      <div className="bg-ws-static-background h-ws-3 w-3/5 rounded-full" />
    </div>
  );
}

/** Three ad cards, fanned, for an empty library or saved view. */
export function EmptyAds() {
  return (
    <div className="mb-ws-18 flex items-center justify-center" aria-hidden>
      <PlaceholderCard className="-mr-ws-9 translate-y-ws-5 -rotate-12" />
      <PlaceholderCard className="z-10 -translate-y-ws-3" />
      <PlaceholderCard className="-ml-ws-9 translate-y-ws-5 rotate-12" />
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
  illustration = true,
  className = "",
}: {
  title: string;
  description: string;
  action?: ReactNode;
  illustration?: boolean;
  className?: string;
}) {
  return (
    <div className={`flex min-h-full w-full flex-1 flex-col items-center justify-center px-ws-9 py-ws-16 text-center ${className}`}>
      {illustration ? <EmptyAds /> : null}
      <h2 className="typography-title-sm text-ws-static-strong">{title}</h2>
      <p className="typography-body-sm text-ws-static-subtle mt-ws-5 max-w-sm">{description}</p>
      {action ? <div className="mt-ws-14">{action}</div> : null}
    </div>
  );
}
