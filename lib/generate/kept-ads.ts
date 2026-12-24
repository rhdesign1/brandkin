import type { GeneratedVariant } from "@/lib/generate/types";

/* What a person did with an ad after it was made, kept with the run on the server. Without a stored run nothing is sent. */

/** Keeps an edited ad, so it comes back the same on another device. */
export function saveEdit(variant: GeneratedVariant): void {
  if (!variant.generationId || !variant.logId) return;
  void fetch("/api/generate/variants", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ generationId: variant.generationId, variantId: variant.logId, variant }) }).catch(() => undefined);
}

/** Adds ads made from others to their run. Gives each its own log id, in order; null where it was not stored. */
export async function saveAds(generationId: string | undefined, variants: GeneratedVariant[]): Promise<(string | null)[]> {
  const none = variants.map(() => null);
  if (!generationId) return none;
  const response = await fetch("/api/generate/variants", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ generationId, variants }) }).catch(() => null);
  const answer = response?.ok ? ((await response.json().catch(() => null)) as { ids?: (string | null)[] } | null) : null;
  return answer?.ids?.length === variants.length ? answer.ids : none;
}
