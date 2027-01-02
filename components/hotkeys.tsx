"use client";

import { useEffect } from "react";

export function Hotkeys() {
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      const target = event.target as HTMLElement | null;
      const typing = Boolean(target?.closest("input, textarea, select, [contenteditable='true']"));
      if (event.key === "/" && !typing) {
        event.preventDefault();
        document.querySelector<HTMLInputElement>("input[name=q]")?.focus();
        return;
      }
      if (typing) return;
      if (document.querySelector("[role=dialog]")) return;
      if (event.key === "Escape") {
        const close = document.querySelector<HTMLAnchorElement>("[data-close-detail]");
        close?.click();
      }
      if (event.key !== "j" && event.key !== "k" && event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
      const cards = [...document.querySelectorAll<HTMLAnchorElement>("[data-card]")];
      if (!cards.length) return;
      const current = cards.findIndex((card) => card === document.activeElement);
      const delta = event.key === "j" || event.key === "ArrowDown" ? 1 : -1;
      const next = cards[current === -1 ? 0 : Math.min(cards.length - 1, Math.max(0, current + delta))];
      event.preventDefault();
      next?.focus();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  return null;
}
