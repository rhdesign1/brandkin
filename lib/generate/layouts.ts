/**
 * Ad layouts. Every run builds its variants in different layouts, chosen from the library ad each one follows,
 * so a round of four never comes back as the same card four times.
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

export function isAdLayout(value: unknown): value is AdLayout {
  return typeof value === "string" && (AD_LAYOUTS as string[]).includes(value);
}

/** The layout for one variant: what the reference ad's layout says, else its archetype. */
export function layoutFor(archetypeNo: number | null | undefined, layoutText?: string | null): AdLayout {
  const text = (layoutText ?? "").toLowerCase();
  if (/full[- ]bleed|photo (background|behind)|background (photo|image)|overlaid on/.test(text)) return "photo";
  if (/\bsplit\b|two columns|left half|right half|side by side/.test(text)) return "split";
  if (/big (number|stat)|large (number|figure|percentage)/.test(text)) return "stat";
  if (/quote|testimonial/.test(text)) return "quote";
  if (/type only|text only|typographic|no image/.test(text)) return "type";
  return BY_ARCHETYPE[archetypeNo ?? 1] ?? "stack";
}

/** One layout per variant, each different while there are layouts left. */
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

/** What the picture shows, per layout. Never text: the ad's words are set in the brand's type. */
export function layoutImageBrief(layout: AdLayout): string {
  switch (layout) {
    case "photo":
      return "An editorial photograph of a real working situation this product's buyers know, natural light, shallow depth of field, calm area near the bottom third for a headline.";
    case "split":
      return "A close, tactile still life or abstract object that stands for the product's outcome, plain backdrop, strong single subject, generous negative space.";
    default:
      return "A clean supporting picture of the product's outcome, simple composition, one subject.";
  }
}

export const NO_TEXT_RULE = "Absolutely no text, letters, numbers, words, captions, signage, screens with writing, UI, logos or watermarks anywhere in the image.";
