import { asQuotes, type BrandKit } from "@/lib/generate/types";

const filled = (lines: string[]) => lines.map((line) => line.trim()).filter(Boolean);

/** What a form leaves behind: lines added and never filled in, spaces around text. */
function cleanEdits(kit: BrandKit): BrandKit {
  const { business } = kit;
  return {
    ...kit,
    name: kit.name.trim(),
    proof: filled(kit.proof),
    quotes: asQuotes(kit.quotes ?? []),
    fonts: kit.fonts.filter((font) => font.family.trim()),
    business: {
      ...business,
      products: business.products.filter((item) => item.name.trim()),
      buyers: business.buyers.filter((item) => item.name.trim()),
      customers: Array.from(new Set(filled(business.customers))),
    },
  };
}

function edited<T extends object>(base: T, draft: T, clean: T): Partial<T> {
  const keys = (Object.keys(draft) as (keyof T)[]).filter((key) => draft[key] !== base[key]);
  return Object.fromEntries(keys.map((key) => [key, clean[key]])) as Partial<T>;
}

/**
 * Puts what was edited in a form over the brand as it is now. `base` is the brand the form opened with:
 * fields nobody touched keep whatever was saved meanwhile.
 */
export function applyEdits(current: BrandKit, base: BrandKit, draft: BrandKit): BrandKit {
  const clean = cleanEdits(draft);
  const business = edited(base.business, draft.business, clean.business);
  return { ...current, ...edited(base, draft, clean), business: { ...current.business, ...business } };
}
