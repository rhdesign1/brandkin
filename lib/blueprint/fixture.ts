/** One answer of the reading model, as it comes back: pixels of a 1000 x 1250 picture. For tests and the page's preview. */
export const FIXTURE_SIZE = { width: 1000, height: 1250 };
export const FIXTURE_AD = { company: "Ramp", texts: ["Close the books in 3 days", "RAMP Close the books in 3 days Book a demo"] };

export function rawBlueprint(change: Record<string, unknown> = {}): Record<string, unknown> {
  const text = (capHeight: number, lines: number, weight = "bold") => ({ capHeight, weight, case: "as_typed", lines, tracking: "tight" });
  return {
    archetypeNo: 1,
    layoutCode: "split_text_visual",
    background: { type: "solid", colorRole: "bg" },
    zones: [
      { id: "a", role: "logo", left: 60, top: 60, right: 220, bottom: 100, z: 1, align: "left", anchor: "top", colorRole: "fg", type: null },
      { id: "b", role: "headline", left: 60, top: 160, right: 900, bottom: 420, z: 1, align: "left", anchor: "top", colorRole: "fg", type: text(70, 2) },
      { id: "c", role: "body", left: 60, top: 450, right: 700, bottom: 520, z: 1, align: "left", anchor: "top", colorRole: "muted", type: text(24, 2, "regular") },
      { id: "d", role: "photo", left: 0, top: 600, right: 1000, bottom: 1250, z: 0, align: "center", anchor: "bottom", colorRole: "bg", type: null },
    ],
    hierarchy: ["b", "d", "c", "a"],
    whitespaceRatio: 0.35,
    density: "medium",
    copy: { hookType: "promise_outcome", formula: "[OUTCOME] in [TIME]", slots: [{ name: "OUTCOME", kind: "outcome", words: 3 }, { name: "TIME", kind: "proof_number", words: 2 }], headlineWordsMin: 4, headlineWordsMax: 8, tone: "plain" },
    visual: { kind: "photo", brief: "A person at a desk, soft window light, wide crop", zoom: 1, frame: "none", shadow: "none" },
    requires: ["proof_number"],
    craftScore: 8,
    reusability: 7,
    defects: [],
    ...change,
  };
}
