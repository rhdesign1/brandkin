"use client";

import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { SearchIcon } from "@/components/filter-column-icons";
import { TextInput } from "@/components/ws";

export function SearchBox({ q, hidden, onSearch }: { q: string; hidden: { name: string; value: string }[]; onSearch?: (query: string) => void }) {
  const form = useRef<HTMLFormElement>(null);
  const timer = useRef<number | null>(null);
  const [text, setText] = useState(q);
  useEffect(() => setText(q), [q]);
  useEffect(() => () => {
    if (timer.current) window.clearTimeout(timer.current);
  }, []);
  return (
    <form ref={form} action="/" method="get" role="search" className="min-w-0" onSubmit={(event) => {
      if (!onSearch) return;
      event.preventDefault();
      onSearch(text);
    }}>
      {hidden.map((field) => (
        <input key={field.name} type="hidden" name={field.name} value={field.value} />
      ))}
      <TextInput>
        <TextInput.Prefix inner>
          <TextInput.Icon icon={SearchIcon} />
        </TextInput.Prefix>
        <TextInput.Input
          type="search"
          name="q"
          value={text}
          placeholder="Search hooks, brands, words on the ad"
          aria-label="Search the library"
          onChange={(event: ChangeEvent<HTMLInputElement>) => {
            const next = event.target.value;
            setText(next);
            if (timer.current) window.clearTimeout(timer.current);
            timer.current = window.setTimeout(() => {
              if (onSearch) onSearch(next);
              else form.current?.requestSubmit();
            }, 280);
          }}
        />
        <TextInput.Suffix inner>
          <TextInput.ClearButton />
        </TextInput.Suffix>
      </TextInput>
    </form>
  );
}
