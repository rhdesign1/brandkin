import { assetSrc } from "@/lib/asset-src";
import type { EvalBrand } from "@/lib/eval/briefs";
import { coerceBrandKit, type BrandAsset, type BrandAssetKind, type BrandKit } from "@/lib/generate/types";

/**
 * Two invented companies with a full kit, so the generator is always tested on the same ground. Their numbers, customers and
 * quotes are made up as well: these kits serve the evaluation only and are never offered to anyone.
 */

const src = (name: string) => assetSrc(`eval/${name}.webp`);
const file = (name: string, kind: BrandAssetKind, label: string, rest: Partial<BrandAsset> = {}): BrandAsset => ({ key: `eval/${name}.webp`, kind, name: `${name}.webp`, mime: "image/webp", size: 3000, addedAt: "2026-12-24T00:00:00Z", label, ...rest });
const logo = (name: string) => ({ primary: src(`${name}-logo`), light: src(`${name}-logo-white`), dark: null, icon: null, madeFrom: src(`${name}-logo`) });
const customers = ["northell", "oakrise", "veldane", "pellworth"].map((name) => file(`logo-${name}`, "customer-logo", name[0].toUpperCase() + name.slice(1)));

const ledgerfen = () => coerceBrandKit({
  brandId: "eval-ledgerfen",
  name: "Ledgerfen",
  website: "https://ledgerfen.example",
  source: "extracted",
  colors: [
    { hex: "#faf8f2", role: "background", surface: "light", textOn: "#16241d", usage: "page" },
    { hex: "#e7efe8", role: "background", surface: "light", textOn: "#16241d", usage: "section" },
    { hex: "#1f5c43", role: "accent", surface: null, textOn: "#ffffff", usage: "cta" },
  ],
  fonts: [
    { role: "display", family: "Newsreader", weight: 500, sizePx: 64, letterSpacing: "-0.02em", source: "google", cssUrl: null },
    { role: "text", family: "Inter", weight: 400, sizePx: 18, letterSpacing: null, source: "google", cssUrl: null },
  ],
  buttons: [{ role: "primary", shape: "rounded", radiusPx: 8, treatment: "fill", fill: "#1f5c43", text: "#ffffff", border: null, padding: "14px 22px", casing: "as-typed", hasIcon: false }],
  logo: logo("ledgerfen"),
  visual: { kind: "photography", notes: "Calm offices in daylight, real desks, paper and screens. No stock smiles.", references: [] },
  headlines: ["Close the month in four days", "Know what is still open", "The books, finished on time"],
  tagline: "Close the month in four days",
  ctas: ["Book a demo"],
  audience: "Controllers and finance leads at companies with 100 to 2,000 people",
  category: "Month-end close software",
  voice: "Calm and exact, like a good controller. Plain words, no exclamation marks.",
  claims: ["Every reconciliation in one list", "Works with the ledger you already have"],
  proof: ["Customers close in 4 days instead of 11", "212 finance teams close with Ledgerfen"],
  quotes: [
    { text: "The first Monday of the month used to be my worst day. Now it is just a Monday.", name: "Helena Brandt", role: "Controller", company: "Northell" },
    { text: "I open one list and see the six things that are left. Nobody asks me for a status any more.", name: "Marcus Lindqvist", role: "Finance Director", company: "Veldane" },
  ],
  business: {
    summary: "Ledgerfen keeps every month-end task, reconciliation and journal in one list, so finance teams see what is open and finish sooner.",
    sellsTo: "b2b",
    goals: ["demos"],
    platforms: ["LinkedIn", "Meta"],
    products: [{ name: "Close checklist", detail: "Every task of the month with its owner and status", price: "" }, { name: "Reconciliations", detail: "Matches accounts to the bank and flags differences", price: "" }],
    buyers: [{ name: "Controllers", detail: "Answer for the close and chase everyone for it", share: 70 }, { name: "Finance directors", detail: "Want numbers earlier in the month", share: 30 }],
    positioning: "The close as one shared list, on top of the ledger a company already has.",
    problem: "The close lives in spreadsheets and messages, so nobody knows what is still open.",
    edge: "Set up in a week, without changing the accounting system.",
    customers: ["Northell", "Oakrise", "Veldane", "Pellworth"],
    assets: [file("ledgerfen-close", "screenshot", "The close checklist", { width: 1600, height: 1000, focus: { x: 0.18, y: 0.02, w: 0.8, h: 0.62 } }), ...customers],
  },
});

const fieldwharf = () => coerceBrandKit({
  brandId: "eval-fieldwharf",
  name: "Fieldwharf",
  website: "https://fieldwharf.example",
  source: "extracted",
  colors: [
    { hex: "#0e1730", role: "background", surface: "dark", textOn: "#ffffff", usage: "page" },
    { hex: "#f3f5fb", role: "background", surface: "light", textOn: "#0e1730", usage: "section" },
    { hex: "#ff7a1a", role: "accent", surface: null, textOn: "#0e1730", usage: "cta" },
  ],
  paint: { style: "gradient", gradients: [{ css: "linear-gradient(135deg, #ff7a1a 0%, #ffb25e 100%)", base: "#ff8f33", colors: ["#ff7a1a", "#ffb25e"], text: "#0e1730" }] },
  fonts: [
    { role: "display", family: "Space Grotesk", weight: 700, sizePx: 60, letterSpacing: "-0.03em", source: "google", cssUrl: null },
    { role: "text", family: "Inter", weight: 400, sizePx: 18, letterSpacing: null, source: "google", cssUrl: null },
  ],
  buttons: [{ role: "primary", shape: "pill", radiusPx: 999, treatment: "fill", fill: "#ff7a1a", text: "#0e1730", border: null, padding: "14px 26px", casing: "as-typed", hasIcon: false }],
  logo: logo("fieldwharf"),
  visual: { kind: "photography", notes: "Tradespeople at work, vans, tools, early light. Real places, a little messy.", references: [] },
  headlines: ["Fill the gaps in the day", "Fourteen crews, one board", "The plan survives the morning"],
  tagline: "Fill the gaps in the day",
  ctas: ["Start free"],
  audience: "Owners and dispatchers of heating, plumbing and electrical firms with 5 to 60 people",
  category: "Field service scheduling",
  voice: "Direct and friendly, the way people talk on site. Short sentences.",
  claims: ["Moves a job to the nearest free crew", "Tells the customer when you are on your way"],
  proof: ["Crews fit in 1.6 more jobs a day", "Free for up to 3 crews"],
  quotes: [{ text: "Two people were off sick and we still got to every job by four.", name: "Dana Moravec", role: "Dispatcher", company: "Pellworth" }],
  business: {
    summary: "Fieldwharf plans the day for field crews and moves jobs when something changes, so there are fewer empty hours.",
    sellsTo: "b2b",
    goals: ["signups"],
    platforms: ["Meta", "LinkedIn"],
    products: [{ name: "Day board", detail: "Every crew and job on one screen", price: "Free for up to 3 crews" }, { name: "Customer texts", detail: "Tells people when the crew is on its way", price: "" }],
    buyers: [{ name: "Owners", detail: "Pay for the hours nobody works", share: 60 }, { name: "Dispatchers", detail: "Rebuild the plan every morning", share: 40 }],
    positioning: "A day board that fixes itself when the day goes wrong.",
    problem: "Plans live on a whiteboard and in a group chat, and fall apart by nine.",
    edge: "A crew can be on the board in ten minutes, without training.",
    customers: ["Pellworth", "Oakrise"],
    assets: [file("fieldwharf-board", "screenshot", "The day board", { width: 1600, height: 1000, focus: { x: 0.02, y: 0.05, w: 0.72, h: 0.6 } }), file("logo-samberry", "partner-logo", "Samberry")],
  },
});

export const EVAL_KITS: Record<Exclude<EvalBrand, "own">, () => BrandKit | null> = { ledgerfen, fieldwharf };
