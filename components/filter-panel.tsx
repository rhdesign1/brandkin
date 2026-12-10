"use client";

import { createContext, useContext, useState, type ReactNode } from "react";
import { PanelLeftCloseIcon, PanelLeftOpenIcon } from "@hugeicons/core-free-icons";
import { IconButton, Tooltip } from "@wideset/react";
import { hi } from "@/components/hugeicon";
import { FILTER_PANEL_COOKIE } from "@/lib/filter-panel-state";

const CollapseFilters = hi(PanelLeftCloseIcon);
const ExpandFilters = hi(PanelLeftOpenIcon);

const FilterPanelContext = createContext<{ open: boolean; toggle: () => void } | null>(null);

function remember(open: boolean) {
  document.cookie = `${FILTER_PANEL_COOKIE}=${open ? "1" : "0"}; Path=/; Max-Age=31536000; SameSite=Lax`;
}

export function FilterPanelProvider({ children, initialOpen = true }: { children: ReactNode; initialOpen?: boolean }) {
  const [open, setOpen] = useState(initialOpen);
  const toggle = () => {
    setOpen((value) => {
      const next = !value;
      remember(next);
      return next;
    });
  };
  return <FilterPanelContext.Provider value={{ open, toggle }}>{children}</FilterPanelContext.Provider>;
}

export function FilterToggle() {
  const panel = useContext(FilterPanelContext);
  if (!panel) return null;
  const label = panel.open ? "Collapse filters" : "Expand filters";
  return (
    <Tooltip size="sm" delayDuration={500}>
      <Tooltip.Trigger asChild>
        <IconButton
          icon={panel.open ? CollapseFilters : ExpandFilters}
          aria-label={label}
          aria-expanded={panel.open}
          aria-controls="library-filters"
          preset="ghost"
          variant="secondary"
          size="md"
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
    <aside
      id="library-filters"
      aria-label="Filters"
      className="scroll-hide border-ws-static-subtle gap-ws-7 py-ws-7 pl-ws-5 pr-ws-6 flex h-full w-[16.25rem] shrink-0 flex-col overflow-auto border-r"
    >
      {children}
    </aside>
  );
}
