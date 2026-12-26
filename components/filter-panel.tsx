"use client";

import { createContext, useContext, useState, type ReactNode } from "react";
import { FilterIcon } from "@hugeicons/core-free-icons";
import { IconButton, Tooltip } from "@wideset/react";
import { hi } from "@/components/hugeicon";
import { FILTER_PANEL_COOKIE } from "@/lib/filter-panel-state";

const FiltersIcon = hi(FilterIcon);

const FilterPanelContext = createContext<{ open: boolean; toggle: () => void } | null>(null);

function remember(open: boolean) {
  document.cookie = `${FILTER_PANEL_COOKIE}=${open ? "1" : "0"}; Path=/; Max-Age=31536000; SameSite=Lax`;
}

/** `persist` keeps the open state for the next visit; pages that start with the filters hidden leave it off. */
export function FilterPanelProvider({ children, initialOpen = true, persist = true }: { children: ReactNode; initialOpen?: boolean; persist?: boolean }) {
  const [open, setOpen] = useState(initialOpen);
  const toggle = () => {
    setOpen((value) => {
      const next = !value;
      if (persist) remember(next);
      return next;
    });
  };
  return <FilterPanelContext.Provider value={{ open, toggle }}>{children}</FilterPanelContext.Provider>;
}

/** The left filter column's state, for a page's own Filters button. */
export function useFilterPanel(): { open: boolean; toggle: () => void } | null {
  return useContext(FilterPanelContext);
}

export function FilterToggle() {
  const panel = useContext(FilterPanelContext);
  if (!panel) return null;
  const label = panel.open ? "Collapse filters" : "Expand filters";
  return (
    <Tooltip size="sm" delayDuration={500}>
      <Tooltip.Trigger asChild>
        <IconButton
          icon={FiltersIcon}
          aria-label={label}
          aria-expanded={panel.open}
          aria-controls="library-filters"
          preset="ghost"
          variant="secondary"
          size="md"
          onClick={panel.toggle}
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
    <aside
      id="library-filters"
      aria-label="Filters"
      className="scroll-hide border-ws-static-subtle gap-ws-7 pt-ws-9 pb-ws-7 pl-ws-5 pr-ws-6 flex h-full w-[var(--panel-left)] shrink-0 flex-col overflow-auto border-r"
    >
      {children}
    </aside>
  );
}
