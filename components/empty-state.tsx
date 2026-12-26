import type { ReactNode } from "react";
import { EmptyArt, type EmptyArtName } from "@/components/empty-art";

/** A page or a list with nothing in it: a small picture, what is going on and the way out (Figma 264:315). */
export function EmptyState({ title, description, action, art }: {
  title: string;
  description: string;
  /** One small button. */
  action?: ReactNode;
  art: EmptyArtName;
}) {
  return (
    <div className="flex min-h-full w-full flex-1 flex-col items-center justify-center px-ws-9 py-ws-16 text-center">
      <div className="empty-state">
        <EmptyArt name={art} />
        <h2 className="font-heading mt-ws-12 text-[18px] leading-[24px] font-medium text-ws-ink">{title}</h2>
        <p className="mt-ws-4 text-[13px] leading-[18px] text-balance text-ws-muted">{description}</p>
        {action ? <div className="mt-ws-12">{action}</div> : null}
      </div>
    </div>
  );
}
