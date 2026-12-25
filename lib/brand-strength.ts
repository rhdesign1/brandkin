import type { BrandKit } from "@/lib/generate/types";

export type BrandTab = "profile" | "voice" | "visuals" | "competitors" | "ads";

export function asBrandTab(value: unknown): BrandTab {
  return value === "voice" || value === "visuals" || value === "competitors" || value === "ads" ? value : "profile";
}

/** The panels the brand is edited in, one per table. */
export type BrandPanel = "business" | "look" | "message" | "proof";

export type StrengthItem = {
  id: string;
  label: string;
  /** The same thing as a next step, short enough for the sidebar's button. */
  ask: string;
  weight: number;
  done: boolean;
  tab: BrandTab;
  /** The panel it is filled in; competitors are added in their own tab. */
  panel: BrandPanel | null;
};

export type BrandStrength = { score: number; items: StrengthItem[]; missing: StrengthItem[]; done: number };

/** How many points of 100 one item is worth. */
export function shareOf(item: StrengthItem, items: StrengthItem[]): number {
  return Math.round((item.weight / items.reduce((sum, entry) => sum + entry.weight, 0)) * 100);
}

const said = (value: string | null | undefined) => Boolean(value?.trim());
const some = (list: string[] | undefined) => Boolean(list?.some((item) => item.trim()));

/** How much of the brand the ads can draw on, 0 to 100, and what is still missing, the most useful first. */
export function brandStrength(kit: BrandKit): BrandStrength {
  const { business } = kit;
  const items: StrengthItem[] = [
    { id: "logo", label: "Logo", ask: "Add logo", weight: 12, done: Boolean(kit.logo.primary || kit.logo.icon), tab: "profile", panel: "look" },
    { id: "summary", label: "What you do", ask: "Say what you do", weight: 10, done: said(business.summary), tab: "profile", panel: "business" },
    { id: "buyers", label: "Who buys", ask: "Add who buys", weight: 10, done: business.buyers.some((item) => item.name.trim()), tab: "profile", panel: "business" },
    { id: "positioning", label: "Positioning", ask: "Add positioning", weight: 10, done: said(business.positioning), tab: "voice", panel: "message" },
    { id: "voice", label: "Tone of voice", ask: "Add your tone", weight: 10, done: said(kit.voice) || said(business.manual?.voice), tab: "voice", panel: "message" },
    { id: "proof", label: "Numbers", ask: "Add numbers", weight: 10, done: some(kit.proof) || some(kit.claims), tab: "voice", panel: "proof" },
    { id: "goals", label: "Goal", ask: "Pick a goal", weight: 8, done: business.goals.length > 0, tab: "profile", panel: "business" },
    { id: "colors", label: "Colors", ask: "Add colors", weight: 8, done: kit.colors.length > 1, tab: "profile", panel: "look" },
    { id: "quotes", label: "Customer quotes", ask: "Add quotes", weight: 7, done: Boolean(kit.quotes?.length), tab: "voice", panel: "proof" },
    { id: "fonts", label: "Fonts", ask: "Add fonts", weight: 5, done: kit.fonts.some((font) => said(font.family)), tab: "profile", panel: "look" },
    { id: "customers", label: "Customers", ask: "Add customers", weight: 5, done: some(business.customers), tab: "voice", panel: "proof" },
    { id: "competitors", label: "Competitors", ask: "Add competitors", weight: 5, done: business.competitors.some((item) => item.state === "confirmed"), tab: "competitors", panel: null },
  ];
  const total = items.reduce((sum, item) => sum + item.weight, 0);
  const filled = items.filter((item) => item.done);
  return {
    score: Math.round((filled.reduce((sum, item) => sum + item.weight, 0) / total) * 100),
    items,
    missing: items.filter((item) => !item.done).sort((a, b) => b.weight - a.weight),
    done: filled.length,
  };
}
