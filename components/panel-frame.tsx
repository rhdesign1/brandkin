"use client";

import { useRef, type ReactNode } from "react";
import { IconButton, Sidepanel } from "@wideset/react";
import { Cancel01Icon } from "@hugeicons/core-free-icons";
import { hi } from "@/components/hugeicon";

const CloseIcon = hi(Cancel01Icon);

/**
 * The side panel things are edited in: a title and a cross, the content, a footer with the buttons.
 * `focusOn` names the [data-field] the cursor starts in; without it the first field takes it on a computer,
 * and nothing does on a phone, where the keyboard would cover the panel.
 */
export function PanelFrame({ title, description, open, onClose, focusOn, footer, children }: {
  title: string;
  description: string;
  open: boolean;
  onClose: () => void;
  focusOn?: string | null;
  footer: ReactNode;
  children: ReactNode;
}) {
  const panel = useRef<HTMLDivElement>(null);
  return (
    <Sidepanel open={open} onOpenChange={(next) => { if (!next) onClose(); }}>
      <Sidepanel.Panel
        ref={panel}
        side="right"
        size="sm"
        className="max-w-[26rem]"
        onOpenAutoFocus={(event) => {
          const root = panel.current;
          if (!root) return;
          event.preventDefault();
          // FormField puts extra attributes on its label, so the field is the box around it.
          const mark = focusOn ? root.querySelector(`[data-field="${focusOn}"]`) : null;
          const field = mark?.closest("[data-slot=form-field]") ?? mark;
          const target = (field ?? root.querySelector("[data-slot=sidepanel-content]"))?.querySelector<HTMLElement>("input:not([type=file]):not([type=color]), textarea, [role=combobox], button:not([data-slot=accordion-trigger])");
          if (field || matchMedia("(pointer: fine)").matches) target?.focus({ preventScroll: true });
          else root.focus();
          field?.scrollIntoView({ block: "center" });
        }}
      >
        <Sidepanel.Header>
          <Sidepanel.Title>{title}</Sidepanel.Title>
          <Sidepanel.Description className="sr-only">{description}</Sidepanel.Description>
          <Sidepanel.Close asChild>
            <IconButton type="button" icon={CloseIcon} aria-label="Close" size="sm" preset="ghost" variant="secondary" className="close-x" />
          </Sidepanel.Close>
        </Sidepanel.Header>
        <Sidepanel.Content className="p-ws-0">{children}</Sidepanel.Content>
        <Sidepanel.Footer>{footer}</Sidepanel.Footer>
      </Sidepanel.Panel>
    </Sidepanel>
  );
}
