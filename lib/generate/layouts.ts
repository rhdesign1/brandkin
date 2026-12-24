/**
 * Ad layouts. An ad takes the layout of the library ad it follows. Four ads built on one ad share its layout and
 * differ in what they say; four built on different ads each keep their own.
 */

export type AdLayout = "photo" | "split" | "stat" | "quote" | "type" | "stack";

export const AD_LAYOUTS: AdLayout[] = ["photo", "type", "split", "stat", "quote", "stack"];

/** The layout each archetype reads best in. */
const BY_ARCHETYPE: Record<number, AdLayout> = {
  1: "photo",
  2: "split",
  3: "stat",
  4: "quote",
  5: "split",
  6: "split",
  7: "type",
  8: "photo",
  9: "stack",
  10: "type",
  11: "type",
  12: "stack",
  13: "stack",
};

/** Which template draws each layout code of the library. Every code is here on purpose; the test compares the list with the taxonomy. */
export const LAYOUT_OF_CODE: Record<string, AdLayout> = {
  full_bleed_photo: "photo",
  portrait_row: "photo",
  video_frame_other: "photo",
  split_text_visual: "split",
  comparison_columns: "split",
  device_frame: "split",
  centered_headline: "type",
  poster_type: "type",
  centered_lockup: "type",
  left_text_block: "stack",
  floating_card: "stack",
  ui_fullbleed_crop: "stack",
  modular_grid: "stack",
  card_stack_list: "stack",
  chat_thread: "stack",
  document_cover: "stack",
  steps_timeline: "stack",
  native_post_mimic: "stack",
};

/** What is known beside the layout code: the ad leads with a number, or the brand has a customer's real words to print. */
export type LayoutFacts = { number?: boolean; quote?: boolean };

export function isAdLayout(value: unknown): value is AdLayout {
  return typeof value === "string" && (AD_LAYOUTS as string[]).includes(value);
}

/** The layout for one variant: what the reference ad's layout says, else its archetype. */
export function layoutFor(archetypeNo: number | null | undefined, layoutText?: string | null, facts: LayoutFacts = {}): AdLayout {
  // A number or a customer's words are the ad itself, whatever frame the reference put them in.
  if (archetypeNo === 3 && facts.number) return "stat";
  if (archetypeNo === 4 && facts.quote) return "quote";
  const text = (layoutText ?? "").trim().toLowerCase();
  if (LAYOUT_OF_CODE[text]) return LAYOUT_OF_CODE[text];
  if (/full[- ]bleed|photo (background|behind)|background (photo|image)|overlaid on/.test(text)) return "photo";
  if (/\bsplit\b|two columns|left half|right half|side by side/.test(text)) return "split";
  if (/big (number|stat)|large (number|figure|percentage)/.test(text)) return "stat";
  if (/quote|testimonial/.test(text)) return "quote";
  if (/type only|text only|typographic|no image/.test(text)) return "type";
  return BY_ARCHETYPE[archetypeNo ?? 1] ?? "stack";
}

/** One layout per variant, each different while there are layouts left. Only for runs logged before layouts were kept. */
export function planLayouts(preferred: AdLayout[]): AdLayout[] {
  const used = new Set<AdLayout>();
  return preferred.map((layout) => {
    const pick = used.has(layout) ? (AD_LAYOUTS.find((item) => !used.has(item)) ?? layout) : layout;
    used.add(pick);
    return pick;
  });
}

/** Does this layout carry a generated picture? The others are type and colour only, and cost no image. */
export function layoutHasImage(layout: AdLayout): boolean {
  return layout === "photo" || layout === "split" || layout === "stack";
}

/** What the copy model must write for the layout. */
export function layoutCopyRule(layout: AdLayout): string {
  switch (layout) {
    case "photo":
      return "Layout: a full-bleed photo with the headline over it. Headline at most 7 words, concrete, no colon.";
    case "split":
      return "Layout: picture on one half, copy on the other. Headline at most 9 words; the body is one short sentence.";
    case "stat":
      return "Layout: one huge figure. The headline starts with a number taken word for word from the brand's claims and proof, followed by at most 5 words saying what it measures. If the brand gives no number, write a 2 to 4 word claim with no number. Never invent a number.";
    case "quote":
      return "Layout: a large quote. Use a customer quote only if the brief or the brand facts contain one, word for word. Otherwise write the brand's promise as one sentence it says itself (\"We …\"), at most 16 words, with no person's name.";
    case "type":
      return "Layout: type only, very large. Headline at most 6 words, a sharp statement or question about the buyer's problem. Body at most 12 words.";
    default:
      return "Layout: headline, a short body, a supporting picture and a button. Headline at most 10 words.";
  }
}

/** What each layout's headline is about, so a set of four does not say the same line four times. */
const SUBJECT: Record<AdLayout, string> = {
  photo: "a moment in the buyer's day when this matters",
  split: "what the product brings together or takes off the buyer's hands, named concretely",
  type: "the buyer's problem, said sharply",
  stat: "a number from the brand's own claims and proof",
  quote: "",
  stack: "what the buyer has once it works",
};

/** Four ads on one layout differ in their angle instead. */
const ANGLES = [
  "what the buyer has once it works",
  "the buyer's problem, said sharply",
  "what the product takes off the buyer's hands, named concretely",
  "a moment in the buyer's day when this matters",
];

/** The angle of one ad when several share a layout; null when the layouts already set them apart. */
export function angleOf(layouts: AdLayout[], index: number): string | null {
  return layouts.filter((layout) => layout === layouts[index]).length > 1 ? ANGLES[index % ANGLES.length] : null;
}

/** One ad's part in its set. The person's own message still wins: then only the wording differs. */
export function setRule(layouts: AdLayout[], index: number): string {
  const layout = layouts[index];
  const angle = angleOf(layouts, index);
  if (layouts.length < 2) return "";
  if (angle && layout !== "quote") {
    const lead = layout === "stat" ? "Take a different number of the brand than the others where it has one; this one is about" : "this one is about";
    return `This ad is seen beside ${layouts.length - 1} others in the same layout and must not repeat their headline: ${lead} ${angle}. If the brief asks for one specific message, keep that message and only word it differently.`;
  }
  if (!SUBJECT[layout]) return "";
  const number = layout !== "stat" && layouts.includes("stat") ? " Another ad of the set carries the brand's number, so leave numbers out of this headline." : "";
  return `This ad is seen beside ${layouts.length - 1} others of the same set and must not repeat their headline: this one is about ${SUBJECT[layout]}.${number} If the brief asks for one specific message, keep that message and only word it differently.`;
}

/** The body without the headline said again, which models like to put on its first line. */
export function withoutHeadline(body: string, headline: string): string {
  const plain = (text: string) => text.toLowerCase().replace(/[^\p{L}\p{N}%]+/gu, " ").trim();
  const [first, ...rest] = body.trim().split(/\n+|(?<=[.!?]["”]?)\s+/);
  const left = rest.join(" ").trim();
  return left && plain(first) === plain(headline) ? left : body.trim();
}

export const NO_TEXT_RULE = "Absolutely no text, letters, numbers, words, captions, signage, screens with writing, UI, logos or watermarks anywhere in the image.";
