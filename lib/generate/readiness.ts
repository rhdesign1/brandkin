import { assetSrc } from "@/lib/asset-src";
import type { Requirement } from "@/lib/blueprint/shape";
import { numbersIn } from "@/lib/generate/numbers";
import type { BrandAsset, BrandKit } from "@/lib/generate/types";
import { pictured, visualKeys, type BrandPicture } from "@/lib/generate/visuals";
import { sourceOfProof, type BrandProof } from "@/lib/proof/proofs";
import type { AdMedia, Screen } from "@/lib/render/design";
import { FAMILIES, FAMILY_IDS, type FamilyId } from "@/lib/render/families";

/** What a brand has for its ads, and what it still needs for a given kind. Nothing is made up to fill a gap. */

export type Person = { name: string; role: string; src: string };
export type Stock = {
  /** Confirmed lines only. */
  numbers: BrandProof[];
  quotes: BrandProof[];
  facts: BrandProof[];
  screens: (Screen & { label: string; feature: string })[];
  /** The brand's own photos and drawings. */
  pictures: BrandPicture[];
  customers: string[];
  partners: { name: string; src: string }[];
  people: Person[];
  /** Lines the kit has but nobody confirmed. */
  open: { numbers: number; quotes: number };
};

const screenOf = (asset: BrandAsset): Screen & { label: string; feature: string } => ({ src: assetSrc(asset.key), width: asset.width ?? 1600, height: asset.height ?? 1000, focus: asset.focus ?? null, label: asset.label ?? "", feature: asset.feature ?? "" });
const pictureOf = (asset: BrandAsset): BrandPicture => ({ src: assetSrc(asset.key), width: asset.width ?? 0, height: asset.height ?? 0, focus: asset.focus ?? null, label: asset.label ?? "", feature: asset.feature ?? "", kind: asset.kind === "illustration" ? "illustration" : "photo" });

export function stockOf(kit: BrandKit | null, proofs: BrandProof[]): Stock {
  // A picture read off the site is the brand's only once the person has said so.
  const assets = (kit?.business.assets ?? []).filter((asset) => asset.verified !== false);
  const of = (kind: BrandAsset["kind"]) => assets.filter((asset) => asset.kind === kind);
  const facts = proofs.filter((proof) => proof.verified);
  return {
    facts,
    numbers: facts.filter((proof) => proof.kind === "number" && proof.value),
    quotes: facts.filter((proof) => proof.kind === "quote" && (proof.person || proof.company)).sort((a, b) => a.text.length - b.text.length),
    screens: of("screenshot").map(screenOf),
    // Words set into a picture would stand beside the ad's own headline.
    pictures: [...of("photo"), ...of("illustration")].filter((asset) => !asset.bakedText && asset.width && asset.height).map(pictureOf),
    customers: of("customer-logo").map((asset) => assetSrc(asset.key)),
    partners: of("partner-logo").map((asset) => ({ name: asset.label ?? "", src: assetSrc(asset.key) })),
    people: of("person").map((asset) => {
      const [name = "", ...role] = (asset.label ?? "").split(",").map((part) => part.trim());
      return { name, role: role.join(", "), src: assetSrc(asset.key) };
    }),
    open: { numbers: proofs.filter((proof) => !proof.verified && proof.kind === "number").length, quotes: proofs.filter((proof) => !proof.verified && proof.kind === "quote").length },
  };
}

/** The person whose words these are, when the brand uploaded their photo. Never someone else's face. */
export function personOf(proof: BrandProof, stock: Stock): Person | null {
  return stock.people.find((person) => person.name && person.name.toLowerCase() === proof.person.toLowerCase()) ?? null;
}

const HAS: Record<Requirement, (stock: Stock, brief: string) => boolean> = {
  proof_number: (stock, brief) => stock.numbers.length > 0 || numbersIn(brief).length > 0,
  proof_source: (stock) => stock.numbers.some((proof) => sourceOfProof(proof)),
  quote: (stock) => stock.quotes.length > 0,
  product_screenshot: (stock) => stock.screens.length > 0,
  customer_logos: (stock) => stock.customers.length >= 3,
  partner_logo: (stock) => stock.partners.length > 0,
  person_photo: (stock) => stock.quotes.some((proof) => personOf(proof, stock)),
};

export function lacks(needs: Requirement[], stock: Stock, brief = ""): Requirement[] {
  return needs.filter((need) => !HAS[need](stock, brief));
}

/** What a layout becomes for a brand that cannot fill it. */
const INSTEAD: Partial<Record<FamilyId, FamilyId>> = { ui_crop: "split", stat: "headline", quote: "headline", lockup: "headline", logo_wall: "headline" };

/** A cover shows a report, a guide or a session. With none in what was asked for, it would announce one that does not exist. */
const HAS_COVER = /\b(guide|report|e-?book|playbook|white ?paper|study|webinar|session|template|handbook|benchmark|survey|course|newsletter)\b/i;

export function fitting(id: FamilyId, stock: Stock, brief = ""): FamilyId {
  if (id === "cover" && !HAS_COVER.test(brief)) return "headline";
  // A layout with a picture shows one of the brand's own, or becomes a layout the brand can fill.
  if (FAMILIES[id].picture) return pictured(id, stock);
  return lacks(FAMILIES[id].needs, stock, brief).length ? INSTEAD[id] ?? "headline" : id;
}

/** Layouts made for an ad type, the best fit first. */
export function familiesFor(type: number): FamilyId[] {
  return FAMILY_IDS.filter((id) => FAMILIES[id].types.includes(type)).sort((a, b) => FAMILIES[a].types.indexOf(type) - FAMILIES[b].types.indexOf(type));
}

export type Gap = { need: Requirement; /** What is missing and what happens without it. */ text: string; action: string; href: string };

export function gapOf(need: Requirement, stock: Stock): Gap {
  const files = "/brand?tab=ads";
  switch (need) {
    case "proof_number":
    case "proof_source":
      return stock.open.numbers
        ? { need, text: `Number ads need a number you have confirmed. ${stock.open.numbers === 1 ? "One from your site is" : `${stock.open.numbers} from your site are`} waiting for you.`, action: "Confirm a number", href: "/brand?tab=voice" }
        : { need, text: "Number ads need a real number about your product and where it comes from.", action: "Add a number", href: "/brand?add=proof" };
    case "quote":
      return stock.open.quotes
        ? { need, text: "Quote ads need a customer quote you have confirmed.", action: "Confirm a quote", href: "/brand?tab=voice" }
        : { need, text: "Quote ads need a real quote with the customer's name and company.", action: "Add a quote", href: "/brand?add=quotes" };
    case "product_screenshot":
      return { need, text: "Product ads show your real screen. Adkin never draws one.", action: "Add a screenshot", href: files };
    case "customer_logos":
      return { need, text: "A customer wall needs at least three customer logos.", action: "Add logos", href: files };
    case "partner_logo":
      return { need, text: "Partnership ads need your partner's logo.", action: "Add the logo", href: files };
    case "person_photo":
      return { need, text: "This layout shows the person who said the quote, so it needs their photo.", action: "Add a photo", href: files };
  }
}

/** What stands between a brand and an ad type: the needs of its first layout. Types other layouts can carry have none. */
export function gapsFor(type: number, stock: Stock, brief = ""): Gap[] {
  const families = familiesFor(type);
  if (!families.length || families.some((id) => !lacks(FAMILIES[id].needs, stock, brief).length)) return [];
  return lacks(FAMILIES[families[0]].needs, stock, brief).map((need) => gapOf(need, stock));
}

/** The brand's own pictures a layout shows: the one the plan named, else a different one for each ad while there are more. */
export function mediaFor(id: FamilyId, stock: Stock, index: number, wanted: string | null = null): AdMedia {
  const nth = <T,>(items: T[]): T | undefined => items[index % Math.max(1, items.length)];
  if (id === "ui_crop") {
    const named = wanted ? visualKeys(stock).find((item) => item.key === wanted && item.kind === "screen") : null;
    const screen = stock.screens.find((item) => item.src === named?.src) ?? nth(stock.screens);
    return screen ? { screen: { src: screen.src, width: screen.width, height: screen.height, focus: screen.focus } } : {};
  }
  if (id === "lockup") {
    const partner = nth(stock.partners);
    return partner ? { partner: partner.src } : {};
  }
  return id === "logo_wall" ? { customers: stock.customers.slice(0, 9) } : {};
}
