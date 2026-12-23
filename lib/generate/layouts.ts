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

/** What each layout's headline is about, so a set of four does not say the same line four times. */
const SUBJECT: Record<AdLayout, string> = {
  photo: "a moment in the buyer's day when this matters",
  split: "what the product brings together or takes off the buyer's hands, named concretely",
  type: "the buyer's problem, said sharply",
  stat: "a number from the brand's own claims and proof",
  quote: "",
  stack: "what the buyer has once it works",
};

/** One ad's part in its set. The person's own message still wins: then only the wording differs. */
export function setRule(layouts: AdLayout[], index: number): string {
  const layout = layouts[index];
  if (layouts.length < 2 || !SUBJECT[layout]) return "";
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
