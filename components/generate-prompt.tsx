"use client";

import { useEffect, useState } from "react";
import { BorderBeam } from "border-beam";
import { toast } from "sonner";
import { Button, Input } from "@/components/primitives";

function useBeamActive(): boolean {
  const [active, setActive] = useState(true);
  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setActive(!query.matches);
    sync();
    query.addEventListener("change", sync);
    return () => query.removeEventListener("change", sync);
  }, []);
  return active;
}

/** Placeholder for the generator. Submission is intentionally not wired yet. */
export function GeneratePrompt() {
  const active = useBeamActive();
  return (
    <div className="fixed bottom-4 left-1/2 z-30 w-[min(24rem,calc(100%-1.5rem))] -translate-x-1/2 rounded-full shadow-lg">
      <BorderBeam
        size="md"
        colorVariant="colorful"
        strength={0.7}
        theme="light"
        borderRadius={9999}
        active={active}
        className="w-full"
      >
        <form
          className="flex h-10 w-full items-center gap-1 rounded-full bg-foreground/90 pr-1 pl-4 backdrop-blur-md"
          onSubmit={(event) => {
            event.preventDefault();
            toast("Coming soon", { description: "Generation will use the library as reference." });
          }}
        >
          <Input
            name="prompt"
            aria-label="Describe an ad to generate"
            placeholder="Describe an ad to generate..."
            className="h-8 min-w-0 flex-1 border-0 bg-transparent px-0 text-sm text-background shadow-none placeholder:text-background/60 focus-visible:border-transparent focus-visible:ring-0"
          />
          <Button
            type="submit"
            size="sm"
            className="h-8 shrink-0 rounded-full bg-background/15 px-3 text-xs text-background hover:bg-background/25"
          >
            Generate
          </Button>
        </form>
      </BorderBeam>
    </div>
  );
}
