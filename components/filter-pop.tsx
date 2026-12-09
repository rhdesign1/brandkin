"use client";

import { useRef, useState, type ReactNode } from "react";
import type { RemixiconComponentType } from "@remixicon/react";
import { IconButton, Popup, Tooltip } from "@wideset/react";

/** Icon filter that opens its list on hover and pins it on click. */
export function FilterPop({
  label,
  on = false,
  icon,
  panel,
}: {
  label: string;
  on?: boolean;
  icon: RemixiconComponentType;
  panel: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const timer = useRef<number | null>(null);

  function show() {
    if (timer.current) window.clearTimeout(timer.current);
    setOpen(true);
  }

  function hide() {
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setOpen(false), 140);
  }

  return (
    <Popup open={open} onOpenChange={setOpen}>
      <Tooltip size="sm" delayDuration={500}>
        <Tooltip.Trigger asChild>
          <Popup.Trigger asChild>
            <IconButton
              icon={icon}
              aria-label={label}
              preset="ghost"
              variant="secondary"
              size="sm"
              className={on || open ? "bg-ws-dynamic-secondary-hover" : undefined}
              onMouseEnter={show}
              onMouseLeave={hide}
            />
          </Popup.Trigger>
        </Tooltip.Trigger>
        <Tooltip.Content side="right">
          <Tooltip.Label>{label}</Tooltip.Label>
        </Tooltip.Content>
      </Tooltip>
      <Popup.Container side="right" align="start" aria-label={label} onMouseEnter={show} onMouseLeave={hide}>
        <Popup.Content className="max-h-[70vh] w-72">{panel}</Popup.Content>
      </Popup.Container>
    </Popup>
  );
}
