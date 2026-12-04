"use client";

import { useEffect, useState } from "react";
import { Badge, Button } from "@/components/primitives";

export type Reference = {
  id: string;
  company: string;
  hook: string | null;
  archetypeNo: number | null;
  hookType: string | null;
  layout: string | null;
};

const KEY = "brandkin.references";

function read(): Reference[] {
  try {
    const parsed = JSON.parse(localStorage.getItem(KEY) || "[]") as Reference[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function ReferenceButton({ reference }: { reference: Reference }) {
  const [on, setOn] = useState(false);
  useEffect(() => {
    const sync = () => setOn(read().some((item) => item.id === reference.id));
    sync();
    window.addEventListener("brandkin-refs", sync);
    return () => window.removeEventListener("brandkin-refs", sync);
  }, [reference.id]);

  return (
    <Button
      type="button"
      size="sm"
      variant={on ? "default" : "secondary"}
      onClick={() => {
        const next = read().filter((item) => item.id !== reference.id);
        if (!on) next.unshift(reference);
        localStorage.setItem(KEY, JSON.stringify(next.slice(0, 12)));
        window.dispatchEvent(new Event("brandkin-refs"));
      }}
    >
      {on ? "In the brief" : "Use as reference"}
    </Button>
  );
}

export function ReferenceTray() {
  const [refs, setRefs] = useState<Reference[]>([]);
  useEffect(() => {
    const sync = () => setRefs(read());
    sync();
    window.addEventListener("brandkin-refs", sync);
    return () => window.removeEventListener("brandkin-refs", sync);
  }, []);
  if (!refs.length) return null;
  return (
    <div className="mt-3 flex flex-wrap items-center gap-2">
      <span className="text-xs text-muted-foreground">{refs.length} for the generator</span>
      {refs.map((item) => (
        <Badge key={item.id} variant="secondary">{item.company}</Badge>
      ))}
      <Button type="button" size="sm" variant="outline" onClick={() => void navigator.clipboard.writeText(JSON.stringify({ references: refs }, null, 2))}>
        Copy brief
      </Button>
      <Button
        type="button"
        size="sm"
        variant="ghost"
        onClick={() => {
          localStorage.removeItem(KEY);
          window.dispatchEvent(new Event("brandkin-refs"));
        }}
      >
        Clear
      </Button>
    </div>
  );
}

type Saved = { name: string; href: string };

export function SavedViews() {
  const [views, setViews] = useState<Saved[]>([]);
  const [name, setName] = useState("");
  useEffect(() => {
    try {
      const parsed = JSON.parse(localStorage.getItem("brandkin.views") || "[]") as Saved[];
      if (Array.isArray(parsed)) setViews(parsed);
    } catch {
      setViews([]);
    }
  }, []);
  return (
    <div className="px-2 pt-3">
      <p className="px-1 text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">Saved views</p>
      {views.map((view) => (
        <a key={view.name + view.href} className="block rounded-lg px-2 py-1 text-sm hover:bg-muted" href={view.href}>{view.name}</a>
      ))}
      <form
        className="mt-2 flex gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          const next = [...views, { name: name.trim() || "Untitled view", href: `${location.pathname}${location.search}` }];
          localStorage.setItem("brandkin.views", JSON.stringify(next.slice(-12)));
          setViews(next.slice(-12));
          setName("");
        }}
      >
        <input value={name} onChange={(event) => setName(event.target.value)} placeholder="Name this view" aria-label="Name this view" className="h-8 min-w-0 flex-1 rounded-lg border border-input bg-card px-2 text-sm" />
        <Button type="submit" size="sm" variant="secondary">Save</Button>
      </form>
    </div>
  );
}
