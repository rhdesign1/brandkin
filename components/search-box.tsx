"use client";

import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { RiSearchLine } from "@remixicon/react";
import { TextInput } from "@/components/ws";

export function SearchBox({ q, hidden }: { q: string; hidden: { name: string; value: string }[] }) {
  const form = useRef<HTMLFormElement>(null);
  const timer = useRef<number | null>(null);
  const [text, setText] = useState(q);
  useEffect(() => setText(q), [q]);
  useEffect(() => () => {
    if (timer.current) window.clearTimeout(timer.current);
  }, []);
  return (
    <form ref={form} action="/" method="get" role="search" className="min-w-0">
      {hidden.map((field) => (
        <input key={field.name} type="hidden" name={field.name} value={field.value} />
      ))}
      <TextInput>
        <TextInput.Prefix inner>
          <TextInput.Icon icon={RiSearchLine} />
        </TextInput.Prefix>
        <TextInput.Input
          type="search"
          name="q"
          value={text}
          placeholder="Search hooks, brands, words on the ad"
          aria-label="Search the library"
          onChange={(event: ChangeEvent<HTMLInputElement>) => {
            setText(event.target.value);
            if (timer.current) window.clearTimeout(timer.current);
            timer.current = window.setTimeout(() => form.current?.requestSubmit(), 280);
          }}
        />
        <TextInput.Suffix inner>
          <TextInput.ClearButton />
        </TextInput.Suffix>
      </TextInput>
    </form>
  );
}
