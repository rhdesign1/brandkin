"use client";

import { createContext, useContext, useState, type ReactNode } from "react";
import { RiFilter3Line } from "@remixicon/react";
import { IconButton, Tooltip } from "@wideset/react";

const FilterPanelContext = createContext<{ open: boolean; toggle: () => void } | null>(null);

export function FilterPanelProvider({ children, initialOpen = true }: { children: ReactNode; initialOpen?: boolean }) {
  const [open, setOpen] = useState(initialOpen);
  return <FilterPanelContext.Provider value={{ open, toggle: () => setOpen((value) => !value) }}>{children}</FilterPanelContext.Provider>;
}

export function FilterToggle() {
  const panel = useContext(FilterPanelContext);
  if (!panel) return null;
  const label = panel.open ? "Hide filters" : "Show filters";
  return (
    <Tooltip size="sm" delayDuration={500}>
      <Tooltip.Trigger asChild>
        <IconButton
          icon={RiFilter3Line}
          aria-label={label}
          aria-pressed={panel.open}
          preset="ghost"
          variant="secondary"
          size="sm"
          onClick={panel.toggle}
          className={panel.open ? "bg-ws-dynamic-secondary-hover" : undefined}
        />
      </Tooltip.Trigger>
      <Tooltip.Content side="right">
        <Tooltip.Label>{label}</Tooltip.Label>
      </Tooltip.Content>
    </Tooltip>
  );
}

export function FilterColumn({ children }: { children: ReactNode }) {
  const panel = useContext(FilterPanelContext);
  if (!panel?.open) return null;
  return (
    <aside aria-label="Filters" className="app-filters border-ws-static-base gap-ws-7 px-ws-6 py-ws-6 flex h-full shrink-0 flex-col overflow-auto border-r">
      {children}
    </aside>
  );
}
