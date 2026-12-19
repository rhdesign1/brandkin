export type SignalKind = "opened" | "edited" | "more_like_this" | "regenerated" | "exported" | "liked" | "disliked";

export function logSignal(input: {
  generationId?: string;
  variantId?: string;
  kind: SignalKind;
  diff?: Record<string, unknown> | null;
}) {
  if (!input.generationId || !input.variantId) return;
  void fetch("/api/generate/events", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      generationId: input.generationId,
      variantId: input.variantId,
      kind: input.kind,
      diff: input.diff ?? null,
    }),
  }).catch(() => undefined);
}
