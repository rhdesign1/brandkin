"use client";

import { toast } from "sonner";
import { Input } from "@/components/primitives";

/** Placeholder for the generator. Submission is intentionally not wired yet. */
export function GeneratePrompt() {
  return (
    <form
      className="fixed bottom-4 left-1/2 z-30 w-[min(26rem,calc(100%-1.5rem))] -translate-x-1/2"
      onSubmit={(event) => {
        event.preventDefault();
        toast("Coming soon", { description: "Generation will use the library as reference." });
      }}
    >
      <Input
        name="prompt"
        aria-label="Describe an ad to generate"
        placeholder="Describe an ad to generate..."
        className="h-10 rounded-full border-border bg-card px-4 shadow-lg"
      />
    </form>
  );
}
