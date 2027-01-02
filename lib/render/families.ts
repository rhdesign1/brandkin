import type { Blueprint, Requirement } from "@/lib/blueprint/shape";

/**
 * The layouts Adkin can draw. A family is one way to build an ad; its parameters (side, alignment, ground, scale) come from the
 * ad it follows. Every library ad belongs to exactly one family, decided by its type and layout code, or by its blueprint once read.
 */

export const FAMILY_IDS = [
  "photo_overlay", "photo_card", "split", "stack", "headline", "poster", "stat", "quote", "ui_crop", "before_after", "comparison",
  "checklist", "grid", "announcement", "cover", "chat", "post", "lockup", "logo_wall",
] as const;
export type FamilyId = (typeof FAMILY_IDS)[number];

/** Parts of an ad's content beyond headline, body and button. */
export type Slot = "eyebrow" | "stat" | "quote" | "items" | "details" | "before_after" | "table" | "messages" | "event" | "post" | "note";

export type Family = {
  id: FamilyId;
  label: string;
  /** One line for the person who picks it. */
  about: string;
  /** Ad types it is made for, the best fit first. */
  types: number[];
  /** Content the copy must bring besides the headline. */
  slots: Slot[];
  /** Whether it shows the body and the button. */
  body: boolean;
  cta: boolean;
  /** Things the brand must own. Without them the layout is not offered. */
  needs: Requirement[];
  /** Room for a picture: made by an image model, or none. */
  picture: boolean;
  /** Longest headline that still sets well, in words. */
  words: number;
};

const family = (id: FamilyId, label: string, about: string, rest: Partial<Omit<Family, "id" | "label" | "about">>): Family => ({ id, label, about, types: [], slots: [], body: true, cta: true, needs: [], picture: false, words: 10, ...rest });

export const FAMILIES: Record<FamilyId, Family> = {
  photo_overlay: family("photo_overlay", "Photo", "One photo edge to edge, the line set over it", { types: [1, 7, 8], body: false, picture: true, words: 9 }),
  photo_card: family("photo_card", "Photo with a card", "A photo with the result on a small card in front", { types: [1, 7, 5], slots: ["note"], body: false, picture: true, words: 9 }),
  split: family("split", "Split", "The message on one half, a picture on the other", { types: [1, 7, 5, 10], picture: true, words: 11 }),
  stack: family("stack", "Text over picture", "Headline and text on top, a picture below", { types: [1, 7, 9], picture: true, words: 11 }),
  headline: family("headline", "Centred line", "One centred line with room around it", { types: [11, 10, 7], words: 11 }),
  poster: family("poster", "Poster", "Very large type that is the whole ad", { types: [11, 7], words: 8 }),
  stat: family("stat", "Number", "One huge number, what it means and where it comes from", { types: [3], slots: ["stat"], needs: ["proof_number"], body: false, words: 10 }),
  quote: family("quote", "Quote", "A customer's own words with their name", { types: [4, 8], slots: ["quote"], needs: ["quote"], body: false, cta: false, words: 60 }),
  ui_crop: family("ui_crop", "Product close-up", "Your real screen, cropped to one readable detail", { types: [5, 1], needs: ["product_screenshot"], words: 10 }),
  before_after: family("before_after", "Before and after", "The old way beside the new one", { types: [2, 7], slots: ["before_after"], body: false, words: 10 }),
  comparison: family("comparison", "Comparison", "A short table of you against the other way", { types: [6], slots: ["table"], body: false, words: 10 }),
  checklist: family("checklist", "Checklist", "A headline and three to five points", { types: [9, 5], slots: ["items"], body: false, words: 10 }),
  grid: family("grid", "Tiles", "Four tiles, one point on each", { types: [9], slots: ["details"], body: false, words: 9 }),
  announcement: family("announcement", "Announcement", "What is new, with the date or place", { types: [10], slots: ["eyebrow", "event"], words: 10 }),
  cover: family("cover", "Cover", "A report, guide or session shown as a cover", { types: [10], slots: ["eyebrow", "event"], body: false, words: 10 }),
  chat: family("chat", "Conversation", "Two or three messages between people", { types: [12, 1, 7], slots: ["messages"], body: false, words: 9 }),
  post: family("post", "Native post", "Looks like a post someone wrote", { types: [12], slots: ["post"], cta: false, words: 14 }),
  lockup: family("lockup", "Two logos", "Your logo beside a partner's", { types: [13], needs: ["partner_logo"], body: false, words: 10 }),
  logo_wall: family("logo_wall", "Customer logos", "A line over the logos of your customers", { types: [13, 3], needs: ["customer_logos"], body: false, words: 10 }),
};

export function isFamily(value: unknown): value is FamilyId {
  return typeof value === "string" && (FAMILY_IDS as readonly string[]).includes(value);
}

/** Where each layout code goes when the ad type does not already decide it. */
const BY_LAYOUT: Record<string, FamilyId> = {
  full_bleed_photo: "photo_overlay",
  video_frame_other: "photo_overlay",
  portrait_row: "photo_card",
  floating_card: "photo_card",
  split_text_visual: "split",
  left_text_block: "stack",
  centered_headline: "headline",
  centered_lockup: "headline",
  poster_type: "poster",
  ui_fullbleed_crop: "ui_crop",
  device_frame: "ui_crop",
  modular_grid: "grid",
  card_stack_list: "checklist",
  steps_timeline: "checklist",
  chat_thread: "chat",
  document_cover: "cover",
  native_post_mimic: "post",
  comparison_columns: "before_after",
};

export type Built = { archetypeNo: number | null; layout: string | null; visualTags?: string[]; blueprint?: Blueprint | null };

/** The family an ad belongs to. The types whose content is the ad (a number, a quote, two states) decide; the rest go by their layout. */
export function familyOf(ad: Built): FamilyId {
  const type = ad.blueprint?.archetypeNo ?? ad.archetypeNo;
  const layout = ad.blueprint?.layoutCode ?? ad.layout ?? "";
  const roles = new Set(ad.blueprint?.zones.map((zone) => zone.role));
  // Two columns of points and a table are their content. An ad that was read and holds neither is not one of them, whatever
  // its type: a "before / after" that is one line over a chart goes by how it is laid out. Unread, its type is all there is.
  const columns = (family: FamilyId): FamilyId => {
    if (!ad.blueprint || roles.has("comparison_column") || roles.has("list") || BY_LAYOUT[layout] === "before_after") return family;
    return BY_LAYOUT[layout] ?? (["photo", "illustration", "ui_shot", "device"].some((role) => roles.has(role as never)) ? "stack" : "headline");
  };
  switch (type) {
    // An outcome scene is a result or a message seen on a scene. Over a photo that is the card in front of it, which a
    // plain photo with a headline lacks; the layouts that show the outcome in another way keep theirs.
    case 1:
      if (layout === "chat_thread" || roles.has("chat_bubble")) return "chat";
      return layout === "full_bleed_photo" || layout === "video_frame_other" || layout === "native_post_mimic" || layout === "floating_card" || layout === "portrait_row" ? "photo_card" : BY_LAYOUT[layout] ?? "photo_card";
    case 2: return columns("before_after");
    case 3: return "stat";
    case 4: return "quote";
    case 5: return "ui_crop";
    case 6: return columns("comparison");
    case 8: return roles.has("quote") ? "quote" : "photo_overlay";
    case 9: return layout === "modular_grid" ? "grid" : "checklist";
    case 10:
      if (layout === "document_cover") return "cover";
      return layout === "full_bleed_photo" ? "photo_overlay" : layout === "split_text_visual" ? "split" : layout === "centered_headline" ? "headline" : "announcement";
    case 11: return layout === "centered_headline" || layout === "centered_lockup" ? "headline" : "poster";
    case 12: return layout === "chat_thread" ? "chat" : "post";
    case 13: return roles.has("customer_logos") || ad.visualTags?.includes("logo_wall") ? "logo_wall" : "lockup";
    default: return BY_LAYOUT[layout] ?? "split";
  }
}

export type RenderParams = {
  align: "left" | "center";
  /** Where the main text sits. */
  anchor: "top" | "middle" | "bottom";
  /** page: the brand's light surface. dark: its dark one. full: its own colour or gradient, edge to edge. */
  ground: "page" | "dark" | "full";
  /** Which half the picture takes when there are two. */
  side: "start" | "end";
  /** Size of the main line against the family's own. */
  scale: number;
  /** Share of the canvas the picture takes in a split or a stack. */
  share: number;
  frame: "none" | "card" | "browser" | "phone";
  upper: boolean;
  decoration: "none" | "grid" | "rings";
};

const BASE: RenderParams = { align: "left", anchor: "bottom", ground: "page", side: "end", scale: 1, share: 0.5, frame: "card", upper: false, decoration: "none" };

const FAMILY_PARAMS: Partial<Record<FamilyId, Partial<RenderParams>>> = {
  headline: { align: "center", anchor: "middle" },
  poster: { ground: "full", anchor: "middle" },
  stat: { ground: "full", anchor: "middle" },
  quote: { anchor: "middle" },
  lockup: { align: "center", anchor: "middle" },
  logo_wall: { align: "center", anchor: "top" },
  announcement: { ground: "full", anchor: "middle" },
  cover: { ground: "full" },
  stack: { anchor: "top" },
  ui_crop: { anchor: "top" },
  checklist: { anchor: "top" },
  grid: { anchor: "top" },
  chat: { anchor: "top" },
};

export function defaultParams(id: FamilyId): RenderParams {
  return { ...BASE, ...FAMILY_PARAMS[id] };
}

const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));
const TEXT_ROLES = ["headline", "stat", "quote", "subhead", "body"];
const PICTURE_ROLES = ["photo", "illustration", "ui_shot", "device"];

/**
 * How the followed ad sets its family. "Close" keeps its proportions; "inspired" keeps only the family and its alignment.
 * Without a blueprint the tags still say on what ground it stands.
 */
export function paramsOf(id: FamilyId, ad: Built & { backgroundStyle?: string | null }, fidelity: "close" | "inspired" = "close"): RenderParams {
  const params = defaultParams(id);
  const blueprint = ad.blueprint;
  const ground = ad.backgroundStyle;
  if (!blueprint) {
    if (fidelity === "close" && ground === "dark_solid") params.ground = "dark";
    if (fidelity === "close" && (ground === "brand_color_flood" || ground === "gradient_mesh")) params.ground = "full";
    if (fidelity === "close" && ground === "light_solid") params.ground = "page";
    return params;
  }
  const main = blueprint.hierarchy.flatMap((zone) => blueprint.zones.find((item) => item.id === zone && TEXT_ROLES.includes(item.role)) ?? [])[0];
  if (main) {
    if (id !== "headline" && id !== "lockup") params.align = main.align === "center" ? "center" : "left";
    if (fidelity === "close") {
      const middle = main.box.y + main.box.h / 2;
      if (id === "photo_overlay" || id === "poster" || id === "headline" || id === "announcement" || id === "stat") params.anchor = middle < 0.38 ? "top" : middle > 0.62 ? "bottom" : "middle";
      params.upper = main.type?.case === "upper";
      const wide = main.box.w * main.box.h;
      params.scale = clamp(0.86 + wide * 0.6, 0.86, 1.18);
    }
  }
  if (fidelity === "inspired") return params;
  const picture = blueprint.zones.filter((zone) => PICTURE_ROLES.includes(zone.role)).sort((a, b) => b.box.w * b.box.h - a.box.w * a.box.h)[0];
  if (picture && main) {
    const beside = Math.abs(picture.box.x + picture.box.w / 2 - (main.box.x + main.box.w / 2)) > Math.abs(picture.box.y + picture.box.h / 2 - (main.box.y + main.box.h / 2));
    params.side = (beside ? picture.box.x + picture.box.w / 2 < 0.5 : picture.box.y + picture.box.h / 2 < 0.5) ? "start" : "end";
    params.share = clamp(beside ? picture.box.w : picture.box.h, 0.38, 0.62);
  }
  const role = blueprint.canvas.background.colorRole;
  params.ground = blueprint.canvas.background.type === "gradient" || role === "accent" ? "full" : role === "fg" ? "dark" : "page";
  params.frame = blueprint.visual.uiTreatment.frame;
  if (blueprint.canvas.background.type === "pattern") params.decoration = "grid";
  return params;
}
