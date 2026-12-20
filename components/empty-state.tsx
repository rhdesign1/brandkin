import type { ReactNode } from "react";
import { EmptyArt, type EmptyArtName } from "@/components/empty-art";

export function EmptyState({
  title,
  description,
  action,
  art = "basket",
  busy = false,
  className = "",
}: {
  title: string;
  description: string;
  action?: ReactNode;
  /** The figure above the title; null for none. */
  art?: EmptyArtName | null;
  /** The figure walks through its answer on its own, while something is still happening. */
  busy?: boolean;
  className?: string;
}) {
  return (
    <div className={`flex min-h-full w-full flex-1 flex-col items-center justify-center px-ws-9 py-ws-16 text-center ${className}`}>
      {art ? <div className="mb-ws-9 flex w-full justify-center"><EmptyArt name={art} busy={busy} /></div> : null}
      <h2 className="typography-title-sm text-ws-static-strong">{title}</h2>
      <p className="typography-body-sm text-ws-static-subtle mt-ws-5 max-w-sm">{description}</p>
      {action ? <div className="mt-ws-14">{action}</div> : null}
    </div>
  );
}
