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

/**
 * A square ad tagged "before / after" that holds no columns: one line at the top left, a line chart across the width with
 * its number at the end, and a foot row with a closing line and the button. Pixels of a 1000 x 1000 picture.
 */
export const CHART_SIZE = { width: 1000, height: 1000 };
export function rawChartBlueprint(change: Record<string, unknown> = {}): Record<string, unknown> {
  const text = (capHeight: number, lines: number, weight = "medium", upper = false) => ({ capHeight, weight, case: upper ? "upper" : "as_typed", lines, tracking: upper ? "wide" : "tight" });
  return {
    archetypeNo: 2,
    layoutCode: "left_text_block",
    background: { type: "solid", colorRole: "fg" },
    zones: [
      { id: "a", role: "logo", left: 80, top: 80, right: 280, bottom: 130, z: 1, align: "left", anchor: "top", colorRole: "bg", type: null },
      { id: "b", role: "headline", left: 80, top: 190, right: 900, bottom: 440, z: 1, align: "left", anchor: "top", colorRole: "bg", type: text(58, 3) },
      { id: "c", role: "stat", left: 860, top: 400, right: 930, bottom: 450, z: 2, align: "right", anchor: "top", colorRole: "muted", type: text(34, 1) },
      { id: "d", role: "stat_label", left: 600, top: 462, right: 930, bottom: 482, z: 2, align: "right", anchor: "top", colorRole: "muted", type: text(13, 1, "regular", true) },
      { id: "e", role: "illustration", left: 80, top: 480, right: 935, bottom: 790, z: 0, align: "center", anchor: "middle", colorRole: "accent", type: null },
      { id: "f", role: "eyebrow", left: 80, top: 815, right: 500, bottom: 835, z: 1, align: "left", anchor: "top", colorRole: "accent", type: text(13, 1, "regular", true) },
      { id: "g", role: "subhead", left: 80, top: 880, right: 470, bottom: 915, z: 1, align: "left", anchor: "bottom", colorRole: "muted", type: text(19, 1, "regular") },
      { id: "h", role: "cta", left: 690, top: 860, right: 930, bottom: 925, z: 1, align: "right", anchor: "bottom", colorRole: "accent", type: text(16, 1, "medium") },
    ],
    hierarchy: ["b", "e", "c", "h", "g", "a"],
    whitespaceRatio: 0.45,
    density: "medium",
    copy: { hookType: "contrast_pair", formula: "[CUSTOMER]'s [COST] was set to [CHANGE]. It [OUTCOME].", slots: [{ name: "CUSTOMER", kind: "other", words: 1 }, { name: "COST", kind: "problem", words: 2 }, { name: "CHANGE", kind: "proof_number", words: 1 }, { name: "OUTCOME", kind: "outcome", words: 2 }], headlineWordsMin: 7, headlineWordsMax: 12, tone: "plain" },
    visual: { kind: "data_viz", brief: "A simple line chart: one dashed line climbing steeply to a marked end point, one solid line staying flat along the bottom", zoom: 1, frame: "none", shadow: "none" },
    requires: ["proof_number"],
    craftScore: 8,
    reusability: 7,
    defects: [],
    ...change,
  };
}
