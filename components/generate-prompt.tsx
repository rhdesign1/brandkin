"use client";

import { toast } from "sonner";
import { Button, Input } from "@/components/primitives";

/** Placeholder for the generator. Submission is intentionally not wired yet. */
export function GeneratePrompt() {
  return (
    <form
      className="fixed bottom-4 left-1/2 z-30 flex h-10 w-[min(24rem,calc(100%-1.5rem))] -translate-x-1/2 items-center gap-1 rounded-full bg-foreground/90 pr-1 pl-4 shadow-lg backdrop-blur-md"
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
  );
}
