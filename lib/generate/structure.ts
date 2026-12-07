export type Tightness = "closer" | "match" | "looser";

/** Structure taken from a library ad. The original brand, wording, and imagery are not fields. */
export type AdStructure = {
  adId: string;
  archetypeNo: number | null;
  layout: string | null;
  hookType: string | null;
  visualElements: string | null;
  visualDescription: string | null;
  tightness: Tightness;
};

export function readTightness(text: string): "closer" | "looser" | null {
  if (/\bcloser\b/i.test(text)) return "closer";
  if (/\blooser\b/i.test(text)) return "looser";
  return null;
}

/** Model instruction for a similar ad. Callers must not pass the reference brand, its lines, or its image. */
export function structureBrief(input: AdStructure): string {
  const distance = input.tightness === "closer"
    ? "Stay close to this layout, hierarchy, and composition."
    : input.tightness === "looser"
      ? "Keep the archetype and hook type, and vary the composition."
      : "Follow this layout, hierarchy, and composition.";
  return [
    "Write a new ad in the brand kit's voice.",
    "Copy the structure only. Do not reuse the reference brand, its wording, or its imagery.",
    distance,
    `Archetype number: ${input.archetypeNo ?? "unknown"}.`,
    `Layout: ${input.layout || "unspecified"}.`,
    `Hook type: ${input.hookType || "unspecified"}.`,
    `Visual elements: ${input.visualElements || "unspecified"}.`,
    `Visual approach: ${input.visualDescription || "unspecified"}.`,
  ].join(" ");
}
