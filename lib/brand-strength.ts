import type { BrandKit } from "@/lib/generate/types";

export type BrandTab = "profile" | "voice" | "competitors" | "ads";

export function asBrandTab(value: unknown): BrandTab {
  return value === "voice" || value === "competitors" || value === "ads" ? value : "profile";
}

/** The editor a missing item opens; "competitors" is edited in its own tab. */
export type BrandPanel = "brand" | "answers" | "buyers" | "products" | "colors" | "type" | "buttons" | "visual" | "positioning" | "voice" | "proof" | "customers" | "quotes" | "rules";

export type StrengthItem = {
  id: string;
  label: string;
  /** The same thing as a next step, short enough for the sidebar. */
  ask: string;
  /** What the ads get from it. Only things the generator really does with the field. */
  gain: string;
  weight: number;
  done: boolean;
  tab: BrandTab;
  panel: BrandPanel | null;
};

export type BrandStrength = { score: number; items: StrengthItem[]; missing: StrengthItem[]; done: number };

const said = (value: string | null | undefined) => Boolean(value?.trim());
const some = (list: string[] | undefined) => Boolean(list?.some((item) => item.trim()));

/** How much of the brand the ads can draw on, 0 to 100, and what is still missing, the most useful first. */
export function brandStrength(kit: BrandKit): BrandStrength {
  const { business } = kit;
  const items: StrengthItem[] = [
    { id: "logo", label: "Logo", ask: "Add your logo", gain: "Goes on every ad.", weight: 12, done: Boolean(kit.logo.primary || kit.logo.icon), tab: "profile", panel: "brand" },
    { id: "summary", label: "What you do", ask: "Say what you do", gain: "Tells the copy what you sell.", weight: 10, done: said(business.summary), tab: "profile", panel: "brand" },
    { id: "buyers", label: "Who buys", ask: "Add who buys", gain: "Ads talk to the people who sign off.", weight: 10, done: business.buyers.some((item) => item.name.trim()), tab: "profile", panel: "buyers" },
    { id: "positioning", label: "Positioning", ask: "Add your positioning", gain: "Gives headlines an angle of your own.", weight: 10, done: said(business.positioning), tab: "voice", panel: "positioning" },
    { id: "voice", label: "Tone of voice", ask: "Set your tone", gain: "Copy sounds like you wrote it.", weight: 10, done: said(kit.voice) || said(business.manual?.voice), tab: "voice", panel: "voice" },
    { id: "proof", label: "Proof", ask: "Add your numbers", gain: "Ads only use numbers you list here.", weight: 10, done: some(kit.proof) || some(kit.claims), tab: "voice", panel: "proof" },
    { id: "goals", label: "Goal", ask: "Pick a goal", gain: "Sets what each ad asks people to do.", weight: 8, done: business.goals.length > 0, tab: "profile", panel: "answers" },
    { id: "colors", label: "Colors", ask: "Add your colors", gain: "Ads come out in your palette.", weight: 8, done: kit.colors.length > 1, tab: "profile", panel: "colors" },
    { id: "quotes", label: "Customer quotes", ask: "Add customer quotes", gain: "Quote ads print a real customer's words.", weight: 7, done: Boolean(kit.quotes?.length), tab: "voice", panel: "quotes" },
    { id: "fonts", label: "Fonts", ask: "Set your fonts", gain: "Headlines and text use your type.", weight: 5, done: kit.fonts.some((font) => said(font.family)), tab: "profile", panel: "type" },
    { id: "customers", label: "Customers you can name", ask: "Name your customers", gain: "Ads can show who already trusts you.", weight: 5, done: some(business.customers), tab: "voice", panel: "customers" },
    { id: "competitors", label: "Competitors", ask: "Add competitors", gain: "Radar follows their ads for you.", weight: 5, done: business.competitors.some((item) => item.state === "confirmed"), tab: "competitors", panel: null },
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
