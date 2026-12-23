"use client";

import type { ReactNode } from "react";
import { KitCell } from "@/components/onboarding-bento";

/** One white sheet of facts, the same card setup shows, split into rows of one or two cells. */
export function Sheet({ children }: { children: ReactNode }) {
  return <div className="onboarding-kit-card overflow-hidden rounded-ws-container-lg">{children}</div>;
}

export function Row({ children }: { children: ReactNode }) {
  return (
    <div className="flex border-t border-ws-static-subtle first:border-t-0 max-sm:flex-col [&>*]:min-w-0 [&>*]:flex-1 [&>*+*]:border-ws-static-subtle max-sm:[&>*+*]:border-t sm:[&>*+*]:border-l">
      {children}
    </div>
  );
}

export function Fact({ label, onEdit, children }: { label: string; onEdit?: () => void; children: ReactNode }) {
  return <KitCell label={label} onEdit={onEdit} shown>{children}</KitCell>;
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="typography-body-md text-ws-static-subtle">{children}</p>;
}
