import { FAMILIES, type FamilyId } from "@/lib/render/families";

/**
 * An ad takes the layout of the ad it follows (lib/render/families.ts says which). Four ads built on one ad share its
 * layout and differ in what they say; four built on different ads each keep their own.
 */
export type AdLayout = FamilyId;

/** Runs logged before layouts were kept: the layout each ad type was drawn in then, one of each kind per run. */
const THEN: Record<number, FamilyId> = { 1: "photo_overlay", 2: "split", 3: "stat", 4: "quote", 5: "split", 6: "split", 7: "poster", 8: "photo_overlay", 9: "stack", 10: "poster", 11: "poster", 12: "stack", 13: "stack" };
const ORDER: FamilyId[] = ["photo_overlay", "poster", "split", "stat", "quote", "stack"];

export function layoutsThen(types: (number | null)[]): FamilyId[] {
  const used = new Set<FamilyId>();
  return types.map((type) => {
    const first = THEN[type ?? 1] ?? "stack";
    const pick = used.has(first) ? ORDER.find((item) => !used.has(item)) ?? first : first;
    used.add(pick);
    return pick;
  });
}

/** Does this layout have room for a generated picture? The others are type, colour and the brand's own files, and cost no image. */
export const layoutHasImage = (id: FamilyId) => FAMILIES[id].picture;

/** What each layout's headline is about, so a set of four does not say the same line four times. */
const SUBJECT: Partial<Record<FamilyId, string>> = {
  photo_overlay: "a moment in the buyer's day when this matters",
  photo_card: "the result the buyer sees once it works",
  split: "what the product brings together or takes off the buyer's hands, named concretely",
  poster: "the buyer's problem, said sharply",
  headline: "the one thing to remember about the product",
  stat: "what the number means for the buyer",
  stack: "what the buyer has once it works",
  ui_crop: "what the buyer can do on this screen",
  before_after: "the change from the old way to the new one",
  comparison: "why the usual way costs more",
  checklist: "everything the product takes care of",
  grid: "everything the product takes care of",
  chat: "a conversation the buyer knows too well",
};

/** Ads on one layout differ in their angle instead. */
const ANGLES = [
  "what the buyer has once it works",
  "the buyer's problem, said sharply",
  "what the product takes off the buyer's hands, named concretely",
  "a moment in the buyer's day when this matters",
];

/** The angle of one ad when several share a layout; null when the layouts already set them apart. */
export function angleOf(layouts: FamilyId[], index: number): string | null {
  return layouts.filter((layout) => layout === layouts[index]).length > 1 ? ANGLES[index % ANGLES.length] : null;
}

/** One ad's part in its set. The person's own message still wins: then only the wording differs. */
export function setRule(layouts: FamilyId[], index: number): string {
  const layout = layouts[index];
  if (layouts.length < 2 || layout === "quote") return "";
  const about = angleOf(layouts, index) ?? SUBJECT[layout];
  if (!about) return "";
  const number = layout !== "stat" && layouts.includes("stat") ? " Another ad of the set carries the brand's number, so leave numbers out of this one." : "";
  return `This ad is seen beside ${layouts.length - 1} others of the same set and must not say the same thing: its headlines are about ${about}.${number} If the brief asks for one specific message, keep that message and only word it differently.`;
}

/** The body without the headline said again, which models like to put on its first line. */
export function withoutHeadline(body: string, headline: string): string {
  const plain = (text: string) => text.toLowerCase().replace(/[^\p{L}\p{N}%]+/gu, " ").trim();
  const [first, ...rest] = body.trim().split(/\n+|(?<=[.!?]["”]?)\s+/);
  const left = rest.join(" ").trim();
  return left && plain(first) === plain(headline) ? left : body.trim();
}

export const NO_TEXT_RULE = "Absolutely no text, letters, numbers, words, captions, signage, screens with writing, UI, logos or watermarks anywhere in the image.";
