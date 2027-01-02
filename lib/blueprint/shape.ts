import { namesCompany, safeDescription, sharesWording, type LeakSource } from "@/lib/generate/leak";
import { ARCHETYPE_FULL, ARCHETYPE_NOTE, facetOf } from "@/lib/taxonomy";

/**
 * A blueprint is how an ad is built: its zones, their order and what the layout needs to work. It says nothing of whose ad
 * it is. The model answers in pixels of the picture it was given, which it does well; here they become fractions of the canvas.
 */

export const SCHEMA_VERSION = 1;

export const ZONE_ROLES = [
  "eyebrow", "headline", "subhead", "body", "cta", "logo", "stat", "stat_label", "source", "quote", "attribution", "ui_shot", "photo",
  "illustration", "customer_logos", "partner_logo", "badge", "list", "comparison_column", "chat_bubble", "device", "decoration",
] as const;
export type ZoneRole = (typeof ZONE_ROLES)[number];

export const REQUIREMENTS = ["proof_number", "proof_source", "quote", "product_screenshot", "customer_logos", "partner_logo", "person_photo"] as const;
export type Requirement = (typeof REQUIREMENTS)[number];

const DEFECTS = ["hdr", "cluttered", "illegible", "low_contrast", "cropped_text"] as const;
const COLOR_ROLES = ["bg", "fg", "accent", "onAccent", "muted"] as const;
const BACKGROUNDS = ["solid", "gradient", "photo", "pattern"] as const;
const ALIGNS = ["left", "center", "right"] as const;
const ANCHORS = ["top", "middle", "bottom"] as const;
const WEIGHTS = ["regular", "medium", "bold", "black"] as const;
const CASES = ["as_typed", "upper"] as const;
const TRACKINGS = ["tight", "normal", "wide"] as const;
const DENSITIES = ["minimal", "medium", "dense"] as const;
const TONES = ["plain", "urgent", "playful", "authoritative"] as const;
const VISUALS = ["none", "photo", "illustration", "ui", "data_viz", "device"] as const;
const FRAMES = ["none", "card", "browser", "phone"] as const;
const SHADOWS = ["none", "soft", "strong"] as const;
const SLOT_KINDS = ["proof_number", "audience", "product", "outcome", "problem", "event", "quote", "other"] as const;

export type Box = { x: number; y: number; w: number; h: number };
export type Zone = {
  id: string;
  role: ZoneRole;
  box: Box;
  z: number;
  align: (typeof ALIGNS)[number];
  anchor: (typeof ANCHORS)[number];
  colorRole: (typeof COLOR_ROLES)[number];
  type: { sizeRatio: number; weight: (typeof WEIGHTS)[number]; case: (typeof CASES)[number]; maxLines: number; tracking: (typeof TRACKINGS)[number] } | null;
};
export type Blueprint = {
  archetypeNo: number;
  layoutCode: string;
  canvas: { aspect: string; background: { type: (typeof BACKGROUNDS)[number]; colorRole: (typeof COLOR_ROLES)[number] } };
  zones: Zone[];
  hierarchy: string[];
  whitespaceRatio: number;
  density: (typeof DENSITIES)[number];
  copy: { hookType: string; formula: string; slots: { name: string; kind: (typeof SLOT_KINDS)[number]; words: number }[]; headlineWords: [number, number]; tone: (typeof TONES)[number] };
  visual: { kind: (typeof VISUALS)[number]; brief: string; uiTreatment: { zoom: number; frame: (typeof FRAMES)[number]; shadow: (typeof SHADOWS)[number] } };
  requires: Requirement[];
  craftScore: number;
  reusability: number;
  defects: (typeof DEFECTS)[number][];
};

export const codesOf = (facet: string) => (facetOf(facet)?.values ?? []).map((value) => value.code);
const LAYOUTS = codesOf("layout");
const HOOKS = codesOf("hook_type");

const pickOne = (values: readonly string[]) => ({ type: "string", enum: [...values] });
const object = (properties: Record<string, unknown>) => ({ type: "object", properties, required: Object.keys(properties), additionalProperties: false });
const list = (items: unknown) => ({ type: "array", items });
const INT = { type: "integer" };
const NUM = { type: "number" };
const TEXT = { type: "string" };

/** What the model must answer with. Limits a schema cannot carry (ranges, boxes on the canvas) are checked in readBlueprint. */
export const BLUEPRINT_SCHEMA = object({
  archetypeNo: { type: "integer", enum: Object.keys(ARCHETYPE_FULL).map(Number) },
  layoutCode: pickOne(LAYOUTS),
  background: object({ type: pickOne(BACKGROUNDS), colorRole: pickOne(COLOR_ROLES) }),
  zones: list(object({
    id: TEXT,
    role: pickOne(ZONE_ROLES),
    left: INT, top: INT, right: INT, bottom: INT,
    z: INT,
    align: pickOne(ALIGNS),
    anchor: pickOne(ANCHORS),
    colorRole: pickOne(COLOR_ROLES),
    type: { anyOf: [object({ capHeight: NUM, weight: pickOne(WEIGHTS), case: pickOne(CASES), lines: INT, tracking: pickOne(TRACKINGS) }), { type: "null" }] },
  })),
  hierarchy: list(TEXT),
  whitespaceRatio: NUM,
  density: pickOne(DENSITIES),
  copy: object({
    hookType: pickOne(HOOKS),
    formula: TEXT,
    slots: list(object({ name: TEXT, kind: pickOne(SLOT_KINDS), words: INT })),
    headlineWordsMin: INT,
    headlineWordsMax: INT,
    tone: pickOne(TONES),
  }),
  visual: object({ kind: pickOne(VISUALS), brief: TEXT, zoom: NUM, frame: pickOne(FRAMES), shadow: pickOne(SHADOWS) }),
  requires: list(pickOne(REQUIREMENTS)),
  craftScore: INT,
  reusability: INT,
  defects: list(pickOne(DEFECTS)),
});

const coded = (facet: string) => (facetOf(facet)?.values ?? []).map((value) => `${value.code}${value.definition ? ` (${value.definition})` : value.label_en ? ` (${value.label_en})` : ""}`).join("; ");

/** The same for every ad, so it can be cached. */
export const BLUEPRINT_RULES = `You read finished B2B ads and write down how each is built, so a designer can set a different brand's message in the same structure. Describe the construction, never the advertiser.

Zones
- One zone per element a designer would place: each text block, the logo, the button, each picture, each column, each chat bubble. Group a row of customer logos, or a list, into one zone. Leave out tiny details.
- left, top, right, bottom are whole pixels in the picture you see, origin at the top left. Boxes hug the element, not its empty surroundings. A full-bleed picture covers the canvas.
- z is the stacking order, 0 at the back. ids are z1, z2 and so on. hierarchy lists the ids in the order the eye reads them.
- type is for text zones, null for the rest. capHeight is the height of a capital letter in pixels, lines the number of lines it is set in.
- colorRole is the part a colour plays: bg the ground, fg the main text, accent the one loud colour, onAccent text on it, muted the quiet text. Never name a colour.

Ad types (archetypeNo)
${Object.entries(ARCHETYPE_FULL).map(([no, name]) => `${no} ${name}: ${ARCHETYPE_NOTE[Number(no)] ?? ""}`).join("\n")}

layoutCode: ${coded("layout")}
hookType: ${coded("hook_type")}

Copy
- formula is the shape of the headline with every specific replaced by a slot in capitals, for example "[OUTCOME] without [PAIN]" or "[NUMBER] [OUTCOME] for [AUDIENCE]". It holds none of the ad's own words beyond connecting words, and no digits.
- slots explains each slot of the formula. headlineWordsMin and headlineWordsMax are how many words a headline can have here and still look right.

Visual
- brief describes the kind of picture in general words: subject type, crop, light, composition. At most 30 words.
- zoom is how much a product screenshot is enlarged against its natural size, 1 when there is none.

requires lists what a brand must own to fill this layout honestly: proof_number a real number, proof_source its source, quote a customer's words, product_screenshot, customer_logos, partner_logo, person_photo a photo of a real, named person. Leave out what a generated picture or plain copy can fill.

craftScore, 1 to 10, is how well the ad is made: hierarchy, type, spacing, one clear idea. 5 is a competent average ad; 8 and up you would show as an example. reusability, 1 to 10, is how well the structure would carry another brand's message.

Never write the advertiser's name, a product name, a person's name, any wording from the ad, or any number from the ad, in any field.`;

export function askFor(size: { width: number; height: number }): string {
  return `The picture is ${size.width} by ${size.height} pixels. Write its blueprint.`;
}

const oneOf = <T extends string>(value: unknown, allowed: readonly T[]): T | null => (typeof value === "string" && (allowed as readonly string[]).includes(value) ? (value as T) : null);
const within = (value: unknown, low: number, high: number): number | null => (typeof value === "number" && Number.isFinite(value) ? Math.min(high, Math.max(low, value)) : null);
const round = (value: number) => Math.round(value * 1000) / 1000;

const ASPECTS: [string, number][] = [["1:1", 1], ["4:5", 0.8], ["9:16", 0.5625], ["1.2:1", 1.2], ["1.91:1", 1.91], ["16:9", 1.778], ["2:3", 0.667]];

export function aspectOf(width: number, height: number): string {
  const ratio = width / height;
  return ASPECTS.reduce((best, item) => (Math.abs(item[1] - ratio) < Math.abs(best[1] - ratio) ? item : best))[0];
}

/** How far a box may lie outside the picture before the reading counts as wrong rather than rounded. */
const SLACK = 0.03;

function boxOf(raw: Record<string, unknown>, size: { width: number; height: number }): Box | null {
  const [left, top, right, bottom] = [raw.left, raw.top, raw.right, raw.bottom].map(Number);
  if (![left, top, right, bottom].every(Number.isFinite) || right <= left || bottom <= top) return null;
  const edges = [left / size.width, top / size.height, right / size.width, bottom / size.height];
  if (edges.some((edge) => edge < -SLACK || edge > 1 + SLACK)) return null;
  const [x, y, x2, y2] = edges.map((edge) => Math.min(1, Math.max(0, edge)));
  return { x: round(x), y: round(y), w: round(x2 - x), h: round(y2 - y) };
}

export type Reading = { blueprint: Blueprint; problem: null } | { blueprint: null; problem: string };
const bad = (problem: string): Reading => ({ blueprint: null, problem });

/**
 * The model's answer as a blueprint, or what is wrong with it. Everything the ad itself says is looked for in the free text:
 * a picture brief loses the parts that hold it, and a headline formula that holds it is left out. The ad's zones say nothing
 * of whose ad it is, so the reading is kept for them.
 */
export function readBlueprint(value: unknown, size: { width: number; height: number }, ad: LeakSource): Reading {
  const raw = (value && typeof value === "object" ? value : {}) as Record<string, any>;
  if (!ARCHETYPE_FULL[raw.archetypeNo]) return bad("Unknown ad type");
  const layoutCode = oneOf(raw.layoutCode, LAYOUTS);
  if (!layoutCode) return bad("Unknown layout code");
  const background = oneOf(raw.background?.type, BACKGROUNDS);
  if (!background) return bad("Unknown background");

  const zones: Zone[] = [];
  for (const item of Array.isArray(raw.zones) ? raw.zones : []) {
    const role = oneOf(item?.role, ZONE_ROLES);
    const box = item && boxOf(item, size);
    if (!role || !box) return bad(role ? `The ${role} box is outside the picture` : "Unknown zone role");
    const type = item.type && typeof item.type === "object" ? item.type : null;
    zones.push({
      id: `z${zones.length + 1}`,
      role,
      box,
      z: within(item.z, 0, 50) ?? 0,
      align: oneOf(item.align, ALIGNS) ?? "left",
      anchor: oneOf(item.anchor, ANCHORS) ?? "top",
      colorRole: oneOf(item.colorRole, COLOR_ROLES) ?? "fg",
      type: type && {
        sizeRatio: round((within(type.capHeight, 0, size.height) ?? 0) / size.height),
        weight: oneOf(type.weight, WEIGHTS) ?? "regular",
        case: oneOf(type.case, CASES) ?? "as_typed",
        maxLines: Math.round(within(type.lines, 1, 12) ?? 1),
        tracking: oneOf(type.tracking, TRACKINGS) ?? "normal",
      },
    });
  }
  if (!zones.length) return bad("No zones");
  if (zones.length > 24) return bad("Too many zones");
  const named = new Map((raw.zones as { id?: unknown }[]).map((item, index) => [String(item.id), `z${index + 1}`]));
  const order = (Array.isArray(raw.hierarchy) ? raw.hierarchy : []).flatMap((id: unknown) => named.get(String(id)) ?? []);
  const hierarchy = [...new Set([...order, ...zones.map((zone) => zone.id)])];

  const hookType = oneOf(raw.copy?.hookType, HOOKS);
  if (!hookType) return bad("Unknown hook type");
  const shape = String(raw.copy?.formula ?? "").replace(/\s+/g, " ").trim().slice(0, 160);
  // A shape that holds a number of the ad, its advertiser or a run of its words would hand them to the writer of a new ad.
  const formula = /\d/.test(shape) || namesCompany(shape, ad.company) || sharesWording(shape.replace(/\[[^\]]*\]/g, " | "), ad.texts) ? "" : shape;
  const slots = (Array.isArray(raw.copy?.slots) ? raw.copy.slots : []).slice(0, 8).flatMap((slot: Record<string, unknown>) => {
    const name = String(slot?.name ?? "").replace(/[^\p{L}\s_-]/gu, "").trim().slice(0, 40);
    return name && !namesCompany(name, ad.company) && !sharesWording(name, ad.texts, 3) ? [{ name, kind: oneOf(slot.kind, SLOT_KINDS) ?? "other", words: Math.round(within(slot.words, 1, 20) ?? 2) }] : [];
  });
  const least = Math.round(within(raw.copy?.headlineWordsMin, 1, 40) ?? 3);
  const most = Math.max(least, Math.round(within(raw.copy?.headlineWordsMax, 1, 60) ?? 10));

  const craftScore = within(raw.craftScore, 1, 10);
  const reusability = within(raw.reusability, 1, 10);
  if (craftScore == null || reusability == null) return bad("No scores");
  const keep = <T extends string>(items: unknown, allowed: readonly T[]) => [...new Set((Array.isArray(items) ? items : []).flatMap((item) => oneOf(item, allowed) ?? []))];
  return {
    problem: null,
    blueprint: {
      archetypeNo: raw.archetypeNo,
      layoutCode,
      canvas: { aspect: aspectOf(size.width, size.height), background: { type: background, colorRole: oneOf(raw.background?.colorRole, COLOR_ROLES) ?? "bg" } },
      zones,
      hierarchy,
      whitespaceRatio: round(within(raw.whitespaceRatio, 0, 1) ?? 0.4),
      density: oneOf(raw.density, DENSITIES) ?? "medium",
      copy: { hookType, formula, slots, headlineWords: [least, most], tone: oneOf(raw.copy?.tone, TONES) ?? "plain" },
      visual: {
        kind: oneOf(raw.visual?.kind, VISUALS) ?? "none",
        brief: safeDescription(String(raw.visual?.brief ?? ""), ad) ?? "",
        uiTreatment: { zoom: round(within(raw.visual?.zoom, 0.2, 10) ?? 1), frame: oneOf(raw.visual?.frame, FRAMES) ?? "none", shadow: oneOf(raw.visual?.shadow, SHADOWS) ?? "none" },
      },
      requires: keep(raw.requires, REQUIREMENTS),
      craftScore: Math.round(craftScore),
      reusability: Math.round(reusability),
      defects: keep(raw.defects, DEFECTS),
    },
  };
}

/** The layout in words, for comparing layouts. The same layout always gives the same text. */
export function layoutText(blueprint: Blueprint): string {
  const third = (value: number) => (value < 0.34 ? "start" : value < 0.67 ? "middle" : "end");
  const zones = blueprint.hierarchy.flatMap((id) => blueprint.zones.find((zone) => zone.id === id) ?? []).map((zone) => {
    const { x, y, w, h } = zone.box;
    return `${zone.role} ${third(y + h / 2)}-${third(x + w / 2)} ${Math.round(w * 10) * 10}x${Math.round(h * 10) * 10} ${zone.align}${zone.type ? ` ${zone.type.weight} size ${Math.round(zone.type.sizeRatio * 200) / 2}` : ""}`;
  });
  return [`layout ${blueprint.layoutCode}`, `background ${blueprint.canvas.background.type} ${blueprint.canvas.background.colorRole}`, `density ${blueprint.density}`, `visual ${blueprint.visual.kind} ${blueprint.visual.uiTreatment.frame}`, ...zones].join("; ");
}

/** What the ad argues and to whom, for matching it to a brand and a brief. */
export function conceptText(blueprint: Blueprint, tags: { industry?: string | null; personas?: string[]; goal?: string | null }): string {
  return [
    ARCHETYPE_FULL[blueprint.archetypeNo],
    `hook ${blueprint.copy.hookType.replace(/_/g, " ")}`,
    blueprint.copy.formula,
    `tone ${blueprint.copy.tone}`,
    tags.industry ? `industry ${tags.industry.replace(/_/g, " ")}` : "",
    tags.personas?.length ? `for ${tags.personas.join(", ").replace(/_/g, " ")}` : "",
    tags.goal ? `goal ${tags.goal.replace(/_/g, " ")}` : "",
  ].filter(Boolean).join("; ");
}

/** Where two readings of one ad disagree, in words for the review page. */
export function disagreements(first: Blueprint, second: Blueprint): string[] {
  const out: string[] = [];
  if (first.archetypeNo !== second.archetypeNo) out.push(`Type: ${ARCHETYPE_FULL[first.archetypeNo]} or ${ARCHETYPE_FULL[second.archetypeNo]}`);
  if (first.layoutCode !== second.layoutCode) out.push(`Layout: ${first.layoutCode.replace(/_/g, " ")} or ${second.layoutCode.replace(/_/g, " ")}`);
  if (Math.abs(first.craftScore - second.craftScore) >= 3) out.push(`Craft: ${first.craftScore} or ${second.craftScore}`);
  const missing = (a: Blueprint, b: Blueprint) => a.requires.filter((need) => !b.requires.includes(need));
  const needs = [...missing(first, second), ...missing(second, first)];
  if (needs.length) out.push(`Needs: ${needs.map((need) => need.replace(/_/g, " ")).join(", ")}`);
  const lead = (item: Blueprint) => item.zones.find((zone) => zone.role === "headline" || zone.role === "stat" || zone.role === "quote")?.box;
  const [a, b] = [lead(first), lead(second)];
  if (a && b && overlap(a, b) < 0.5) out.push("The main text is boxed differently");
  return out;
}

/** Shared area of two boxes over their joint area. */
export function overlap(a: Box, b: Box): number {
  const w = Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x));
  const h = Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
  const shared = w * h;
  return shared / (a.w * a.h + b.w * b.h - shared || 1);
}
