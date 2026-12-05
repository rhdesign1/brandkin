"use client";

import { useEffect, useRef } from "react";
import { Input } from "@/components/primitives";

export function SearchBox({ q, hidden }: { q: string; hidden: { name: string; value: string }[] }) {
  const form = useRef<HTMLFormElement>(null);
  const timer = useRef<number | null>(null);
  useEffect(() => () => {
    if (timer.current) window.clearTimeout(timer.current);
  }, []);
  return (
    <form ref={form} action="/" method="get" role="search" className="relative min-w-0 flex-1">
      {hidden.map((field) => (
        <input key={field.name} type="hidden" name={field.name} value={field.value} />
      ))}
      <Input
        name="q"
        defaultValue={q}
        key={q}
        placeholder="Search hooks, brands, words on the ad"
        aria-label="Search the library"
        className="h-9 bg-card pr-10"
        onChange={() => {
          if (timer.current) window.clearTimeout(timer.current);
          timer.current = window.setTimeout(() => form.current?.requestSubmit(), 280);
        }}
      />
      <kbd className="pointer-events-none absolute top-1.5 right-2 rounded-md border border-border bg-muted px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">/</kbd>
    </form>
  );
}
