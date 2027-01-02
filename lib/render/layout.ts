import type { Blueprint, Box, ZoneRole } from "@/lib/blueprint/shape";
import type { AdExtras, AdMedia } from "@/lib/render/design";
import { FAMILIES, type FamilyId } from "@/lib/render/families";
import { isTall, SAFE_ZONES, safeInsets } from "@/lib/render/zones";

/*
 * Where each part of an ad stands, taken from the ad it follows: boxes as shares of the canvas, with what each holds and how
 * large its type is. None of that ad's words or pictures. A new ad drawn from it has the followed ad's structure and the
 * brand's own content, colours and type. Everything here is arithmetic, so the same ad is always drawn the same.
 */

export type Tone = "bg" | "fg" | "accent" | "onAccent" | "muted";
export type LayoutZone = {
  role: ZoneRole;
  box: Box;
  z: number;
  align: "left" | "center" | "right";
  tone: Tone;
  /** Height of a capital letter over the height of the canvas; 0 for what is not text. */
  size: number;
  heavy: boolean;
  upper: boolean;
};
export type ZoneLayout = {
  /** Width over height of the canvas the zones were read on. */
  ratio: number;
  zones: LayoutZone[];
  /** Shapes of canvas, width over height, in which these places did not hold the ad. There it is drawn as its family, and the other sizes keep the places. */
  not?: number[];
};

const ROLES: readonly ZoneRole[] = [
  "eyebrow", "headline", "subhead", "body", "cta", "logo", "stat", "stat_label", "source", "quote", "attribution", "ui_shot", "photo",
  "illustration", "customer_logos", "partner_logo", "badge", "list", "comparison_column", "chat_bubble", "device", "decoration",
];
const TONES: readonly Tone[] = ["bg", "fg", "accent", "onAccent", "muted"];
const PICTURES: readonly ZoneRole[] = ["photo", "illustration", "ui_shot", "device"];
const RATIOS: Record<string, number> = { "1:1": 1, "4:5": 0.8, "9:16": 0.5625, "1.2:1": 1.2, "1.91:1": 1.91, "16:9": 1.778, "2:3": 0.667 };

/** Layouts whose content the zones of an ad can hold. The others are their content: a table is drawn as a table. */
const DRAWN = new Set<FamilyId>(["photo_overlay", "photo_card", "split", "stack", "headline", "poster", "stat", "quote", "ui_crop", "announcement"]);

const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));
const areaOf = (zone: LayoutZone) => zone.box.w * zone.box.h;

/** The layout of a read ad for a new ad of this family, or null when its zones cannot carry what the family says. */
export function layoutOf(blueprint: Blueprint | null | undefined, family: FamilyId): ZoneLayout | null {
  if (!blueprint || !DRAWN.has(family)) return null;
  const zones: LayoutZone[] = blueprint.zones.filter((zone) => zone.box.w >= 0.012 && zone.box.h >= 0.008).slice(0, 20).map((zone) => ({
    role: zone.role,
    box: zone.box,
    z: zone.z,
    align: zone.align,
    tone: zone.colorRole,
    size: zone.type?.sizeRatio ?? 0,
    heavy: zone.type?.weight === "bold" || zone.type?.weight === "black",
    upper: zone.type?.case === "upper",
  }));
  const has = (...roles: ZoneRole[]) => zones.some((zone) => roles.includes(zone.role));
  if (family === "stat" ? !has("stat") : !has("headline", "quote")) return null;
  if ((FAMILIES[family].picture || family === "ui_crop") && !has(...PICTURES)) return null;
  return { ratio: RATIOS[blueprint.canvas.aspect] ?? 1, zones };
}

/** A layout read back from a kept ad or sent by a browser. */
export function asLayout(value: unknown): ZoneLayout | null {
  const raw = value && typeof value === "object" ? (value as Record<string, unknown>) : null;
  const ratio = typeof raw?.ratio === "number" && raw.ratio > 0.3 && raw.ratio < 3 ? raw.ratio : null;
  if (!raw || !ratio || !Array.isArray(raw.zones)) return null;
  const share = (item: unknown) => (typeof item === "number" && Number.isFinite(item) ? clamp(item, 0, 1) : null);
  const zones = raw.zones.slice(0, 20).flatMap((item: Record<string, unknown> | null): LayoutZone[] => {
    const box = (item?.box ?? {}) as Record<string, unknown>;
    const [x, y, w, h] = [share(box.x), share(box.y), share(box.w), share(box.h)];
    const role = ROLES.find((name) => name === item?.role);
    if (!item || !role || x === null || y === null || !w || !h) return [];
    return [{
      role,
      box: { x, y, w: Math.min(w, 1 - x), h: Math.min(h, 1 - y) },
      z: typeof item.z === "number" ? clamp(Math.round(item.z), 0, 50) : 0,
      align: item.align === "center" || item.align === "right" ? item.align : "left",
      tone: TONES.find((name) => name === item.tone) ?? "fg",
      size: typeof item.size === "number" ? clamp(item.size, 0, 0.5) : 0,
      heavy: item.heavy === true,
      upper: item.upper === true,
    }];
  });
  const not = (Array.isArray(raw.not) ? raw.not : []).filter((item): item is number => typeof item === "number" && item > 0.3 && item < 3).slice(0, 8);
  return zones.some((zone) => zone.role === "headline" || zone.role === "quote" || zone.role === "stat") ? { ratio, zones, ...(not.length ? { not } : {}) } : null;
}

/** The part of a canvas, from top to bottom, that text may use: all of it, or on a tall ad what the app that shows it leaves uncovered. */
const band = (ratio: number) => (ratio <= 0.62 ? { top: SAFE_ZONES.tall.top, bottom: 1 - SAFE_ZONES.tall.bottom } : { top: 0, bottom: 1 });
const liveRatio = (ratio: number) => ratio / (band(ratio).bottom - band(ratio).top);

/**
 * Whether an ad of this size is close enough in shape to the one the zones were read on. What is compared is the part text
 * may use: a story's is nearly a 4:5 ad, so the two can follow one another. Further apart, shares of a canvas mean something else.
 */
export function near(layout: ZoneLayout, width: number, height: number): boolean {
  if (layout.not?.some((ratio) => Math.abs(ratio - width / height) < 0.005)) return false;
  return Math.abs(Math.log(liveRatio(width / height) / liveRatio(layout.ratio))) <= Math.log(1.32);
}

/** The zone a made picture goes in: the largest photo or drawing, or the screen where the layout shows one. */
export function pictureZone(layout: ZoneLayout): LayoutZone | null {
  const largest = (roles: ZoneRole[]) => layout.zones.filter((zone) => roles.includes(zone.role) && areaOf(zone) >= 0.1).sort((a, b) => areaOf(b) - areaOf(a))[0] ?? null;
  return largest(["photo", "illustration"]) ?? largest(["ui_shot", "device"]);
}

/** Where a picture must stay calm because the main line is set over it, or null when no text stands on it. */
export function calmPart(layout: ZoneLayout): "top" | "middle" | "bottom" | null {
  const picture = pictureZone(layout);
  const line = layout.zones.find((zone) => zone.role === "headline") ?? layout.zones.find((zone) => zone.role === "quote" || zone.role === "stat");
  if (!picture || !line || shared(picture.box, line.box) < 0.6 * line.box.w * line.box.h) return null;
  const at = (line.box.y + line.box.h / 2 - picture.box.y) / picture.box.h;
  return at < 0.4 ? "top" : at > 0.6 ? "bottom" : "middle";
}

export type Px = { x: number; y: number; w: number; h: number };
/** What a text or a mark stands on. */
export type Under = "ground" | "photo" | "accent" | "muted";
export type PartKind = "eyebrow" | "headline" | "minor" | "body" | "stat" | "label" | "source" | "attribution" | "event" | "note" | "cta";
export type Part = { kind: PartKind; /** Font size to start from, in pixels. */ size: number; /** Room above it. */ gap: number; /** The widest it is set. */ width: number; heavy: boolean; upper: boolean; tone: Tone };
/** Texts that stand under one another and move together when one of them grows. */
export type Group = { room: Px; /** "middle" is for a line that was given the whole strip it stands in. */ anchor: "top" | "middle" | "bottom"; align: "left" | "center" | "right"; under: Under; parts: Part[] };
export type Mark = { kind: "logo" | "cta" | "note"; box: Px; align: "left" | "center" | "right"; under: Under };
export type Shot = { /** A chart is drawn on the ad's own ground: nothing stands on it and no veil is laid over it. */ kind: "picture" | "screen" | "person" | "chart"; box: Px; /** It runs to an edge of the ad. */ bleed: boolean };
export type Panel = { box: Px; tone: "accent" | "muted" };
/** Darkening of a picture where text stands on it. `reach` is how far into the picture the text goes, as a share of it. */
export type Scrim = { box: Px; side: "top" | "bottom" | "all"; reach: number };
export type Arranged = { panels: Panel[]; shots: Shot[]; scrims: Scrim[]; groups: Group[]; marks: Mark[] };

/** What the ad has to put on a layout. */
export type Content = {
  family: FamilyId;
  headline: boolean;
  body: boolean;
  cta: boolean;
  eyebrow: boolean;
  stat: boolean;
  source: boolean;
  byline: boolean;
  note: boolean;
  event: boolean;
  picture: boolean;
  /** A chart drawn from one of the brand's numbers stands where the followed ad has its picture. */
  chart: boolean;
  screen: boolean;
  person: boolean;
  /** How long the texts are, in letters: a place is taken only when the words fit it at a size worth reading. */
  chars: { headline: number; body: number; label: number; /** The button's label. Left out, a usual one is assumed. */ cta?: number };
};
export type Canvas = { w: number; h: number; u: number; pad: { top: number; right: number; bottom: number; left: number } };

/** The measures every ad of this size is drawn with: its unit and the margins text keeps. */
export function canvasOf(width: number, height: number): Canvas {
  const ratio = width / height;
  const u = (Math.min(width, height) / 100) * (ratio >= 1.5 ? 1.3 : isTall(width, height) ? 1.08 : 1);
  const safe = safeInsets(width, height);
  const edge = 6.4 * u;
  return { w: width, h: height, u, pad: { top: Math.max(edge, safe.top), bottom: Math.max(edge, safe.bottom), left: Math.max(edge, safe.side), right: Math.max(edge, safe.side) } };
}

/** What an ad says and shows, as far as a layout needs to know it. */
export type Said = { family: FamilyId; headline: string; body: string; cta: string; extras: AdExtras; media: AdMedia; /** A made picture, or icons in its place. */ picture: boolean };

export function contentOf(said: Said): Content {
  const { family, extras, media } = said;
  const stat = family === "stat" ? extras.stat : undefined;
  const event = family === "announcement" ? extras.event : undefined;
  const note = family === "photo_card" ? extras.note : undefined;
  const chart = Boolean(extras.chart) && FAMILIES[family].picture;
  return {
    family,
    headline: stat ? Boolean(stat.label && said.headline && said.headline !== stat.label) : Boolean(said.headline),
    body: FAMILIES[family].body && Boolean(said.body),
    // The card of a result takes the button's place.
    cta: FAMILIES[family].cta && Boolean(said.cta) && !note,
    eyebrow: family === "announcement" && Boolean(extras.eyebrow),
    stat: Boolean(stat),
    source: Boolean(stat?.source),
    byline: family === "quote" && Boolean(extras.quote),
    note: Boolean(note),
    event: Boolean(event?.when || event?.where),
    // Never beside a customer's words: a made photo of a person there passes for the person quoted. And never beside the
    // brand's own screen, which is the picture of such an ad.
    picture: said.picture && !chart && family !== "quote" && family !== "ui_crop",
    chart,
    screen: family === "ui_crop" && Boolean(media.screen),
    person: family === "quote" && Boolean(media.person),
    chars: { headline: said.headline.length, body: said.body.length, label: (stat?.label || said.headline).length, cta: said.cta.length },
  };
}

/** Whether a made picture would be shown in the followed ad's places, for an ad that says this. */
export function showsPicture(layout: ZoneLayout, said: Said, size: { width: number; height: number }): boolean {
  if (!near(layout, size.width, size.height)) return false;
  return Boolean(arrange(layout, contentOf({ ...said, picture: true }), canvasOf(size.width, size.height))?.shots.some((shot) => shot.kind === "picture"));
}

/** Whether the followed ad's places hold this ad in this size. */
export function holds(layout: ZoneLayout, said: Said, size: { width: number; height: number }): boolean {
  return near(layout, size.width, size.height) && arrange(layout, contentOf(said), canvasOf(size.width, size.height)) !== null;
}

function shared(a: Box, b: Box): number {
  const w = Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x));
  const h = Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
  return w * h;
}
const across = (a: Px, b: Px) => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x));
const down = (a: Px, b: Px) => Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
const union = (boxes: Px[]): Px => {
  const x = Math.min(...boxes.map((box) => box.x));
  const y = Math.min(...boxes.map((box) => box.y));
  return { x, y, w: Math.max(...boxes.map((box) => box.x + box.w)) - x, h: Math.max(...boxes.map((box) => box.y + box.h)) - y };
};

/** Least, most and usual size of each text, in hundredths of the ad's shorter side. */
const SIZES: Record<Exclude<PartKind, "note" | "cta">, [number, number, number]> = {
  headline: [5.6, 13, 8],
  minor: [4, 4.6, 4.3],
  stat: [20, 34, 24],
  body: [3.3, 4.6, 3.7],
  eyebrow: [2.6, 3.4, 3],
  label: [3.8, 6.4, 5.2],
  source: [2.3, 2.6, 2.4],
  attribution: [3.1, 3.7, 3.4],
  event: [3.1, 3.8, 3.5],
};
/** Room above a part that has no place of its own in the followed ad. */
const GAPS: Record<PartKind, number> = { eyebrow: 0, headline: 2.4, minor: 2.2, body: 2.4, stat: 0, label: 1.6, source: 3, attribution: 3.4, event: 2.8, note: 3.6, cta: 3.6 };

type Member = { kind: PartKind; zone: LayoutZone | null; box: Px | null };

/**
 * The ad's parts on a canvas of this size. Texts that stand under one another form a group, which gets all the room up to
 * the next thing in its way, so a longer line than the followed ad had still has its place. Null when the layout cannot hold
 * this ad: it is then drawn the way its family is.
 */
export function arrange(layout: ZoneLayout, content: Content, canvas: Canvas, why?: string[]): Arranged | null {
  // A button the followed ad has no place for follows the text where there is room, and takes a free corner at the foot where there is not.
  return attempt(layout, content, canvas, false, why) ?? attempt(layout, content, canvas, true, why);
}

function attempt(layout: ZoneLayout, content: Content, canvas: Canvas, corner0: boolean, why?: string[]): Arranged | null {
  const { w: W, h: H, u, pad } = canvas;
  /** Why the places were not used, for whoever asks. */
  const no = (reason: string): null => { why?.push(reason); return null; };
  const edge = (value: number) => (value < 0.035 ? 0 : value > 0.965 ? 1 : value);
  // From top to bottom the places are brought from the part of the followed ad that text may use to that part of this ad:
  // the middle of a story becomes the whole of a 4:5 ad, and the other way round.
  const [from, to] = [band(layout.ratio), band(W / H)];
  const stretch = (to.bottom - to.top) / (from.bottom - from.top);
  const lower = (y: number) => to.top + (y - from.top) * stretch;
  const px = (box: Box): Px => ({ x: box.x * W, y: lower(box.y) * H, w: box.w * W, h: box.h * stretch * H });
  /** A picture or a field of colour that nearly reaches an edge reaches it, also where the followed ad was taller or shorter. */
  const surface = (box: Box): Px => {
    const [x0, x1] = [edge(box.x), edge(box.x + box.w)];
    const y0 = edge(box.y) === 0 ? 0 : edge(clamp(lower(box.y), 0, 1));
    const y1 = edge(box.y + box.h) === 1 ? 1 : edge(clamp(lower(box.y + box.h), 0, 1));
    return { x: x0 * W, y: y0 * H, w: (x1 - x0) * W, h: Math.max(0, y1 - y0) * H };
  };
  /** Text, logo and button stay inside the margins and out of what the app covers. */
  const inside = (box: Px): Px => {
    const w = Math.min(box.w, W - pad.left - pad.right);
    const h = Math.min(box.h, H - pad.top - pad.bottom);
    return { x: clamp(box.x, pad.left, W - pad.right - w), y: clamp(box.y, pad.top, H - pad.bottom - h), w, h };
  };
  const zones = [...layout.zones].sort((a, b) => a.z - b.z);
  const of = (...roles: ZoneRole[]) => zones.filter((zone) => roles.includes(zone.role));
  // A place counts by what is left of it on this canvas: one that lay at the foot of a story, under what the app covers, is gone on a square.
  const shown = (zone: LayoutZone) => { const box = surface(zone.box); return (box.w * box.h) / (W * H); };
  const largest = (list: LayoutZone[]) => list.filter((zone) => shown(zone) >= 0.04).sort((a, b) => shown(b) - shown(a))[0] ?? null;

  // Pictures. One made picture and one screen at most: each goes in the largest place meant for it.
  const shots: Shot[] = [];
  const taken = new Set<LayoutZone>();
  /** `grown` is the same place with the room of what stood at it in the followed ad and stands nowhere in this one. */
  const put = (zone: LayoutZone | null, kind: Shot["kind"], grown: LayoutZone | null = zone): boolean => {
    if (!zone) return false;
    // A chart keeps the margins text keeps; a picture may run to the edge.
    const box = kind === "chart" ? inside(px((grown ?? zone).box)) : surface((grown ?? zone).box);
    taken.add(zone);
    shots.push({ kind, box, bleed: kind !== "chart" && (box.x <= 0 || box.y <= 0 || box.x + box.w >= W || box.y + box.h >= H) });
    return true;
  };
  const byline = of("attribution")[0] ?? null;
  const centre = (box: Box) => [box.x + box.w / 2, box.y + box.h / 2];
  const apart = (a: Box, b: Box) => Math.hypot(centre(a)[0] - centre(b)[0], centre(a)[1] - centre(b)[1]);
  // A small photo beside a name is the person quoted, never a made picture.
  const face = of("photo").find((zone) => areaOf(zone) < 0.09 && (content.family === "quote" || (byline !== null && apart(zone.box, byline.box) < 0.3))) ?? null;
  if (face) {
    if (content.person) put(face, "person");
    taken.add(face);
  }
  const open = (...roles: ZoneRole[]) => of(...roles).filter((zone) => !taken.has(zone));
  // A layout built around a picture is nothing without it: the family has its own way to do without.
  if (FAMILIES[content.family].picture && !content.picture && !content.chart) return no("no picture");
  // A number and its label that the followed ad sets at its chart are part of the chart: the new one takes their room too,
  // down to the foot of the text above it.
  const withFigure = (zone: LayoutZone | null): LayoutZone | null => {
    if (!zone) return null;
    const { box } = zone;
    const own = of("stat", "stat_label").filter((item) => item.box.x < box.x + box.w && item.box.x + item.box.w > box.x && item.box.y + item.box.h > box.y - 0.1 && item.box.y < box.y + box.h + 0.1);
    const above = of("headline", "quote", "subhead", "body").filter((item) => item.box.y + item.box.h / 2 < box.y).map((item) => item.box.y + item.box.h);
    const top = Math.min(box.y, Math.max(Math.min(box.y, ...own.map((item) => item.box.y)), ...above));
    const bottom = Math.max(box.y + box.h, ...own.map((item) => item.box.y + item.box.h));
    return { ...zone, box: { ...box, y: top, h: bottom - top } };
  };
  const grow = (zone: LayoutZone | null, kind: Shot["kind"]) => put(zone, kind, content.stat ? zone : withFigure(zone));
  if (content.chart && !grow(largest(open("illustration", "photo")), "chart") && !grow(largest(open("ui_shot", "device")), "chart")) return no("no place for the chart");
  // The brand's screen is the one picture of its ad, so it takes the largest place for any picture.
  // A screen or a picture that stands where the followed ad has a chart with its number takes that number's room too: a wide
  // strip alone shows too little of a screen.
  if (content.screen && !grow(largest(open(...PICTURES)), "screen")) return no("no place for the screen");
  if (content.picture && !grow(largest(open("photo", "illustration")), "picture") && !grow(largest(open("ui_shot", "device")), "picture") && FAMILIES[content.family].picture) return no("no place for the picture");

  // Texts, each in the zone of its kind.
  const members: Member[] = [];
  const use = (kind: PartKind, zone: LayoutZone | null | undefined): boolean => {
    if (!zone) return false;
    members.push({ kind, zone, box: inside(px(zone.box)) });
    return true;
  };
  const quoted = content.family === "quote";
  const line = (quoted ? of("quote")[0] : undefined) ?? of("headline")[0] ?? of("quote")[0];
  const figure = content.stat ? of("stat")[0] : undefined;
  if (content.family === "stat" ? !figure : !line) return no("no place for the main line");
  const has: Partial<Record<PartKind, boolean>> = {};
  if (content.stat) {
    has.stat = use("stat", figure);
    // What the number measures stands under it; a line of the headline's own comes after, where there is one.
    has.label = use("label", of("stat_label")[0]);
    if (content.headline) has.minor = use("minor", line && line !== figure ? line : null);
    if (content.source) has.source = use("source", of("source")[0]);
  } else has.headline = use("headline", line);
  if (content.body) has.body = use("body", of("subhead")[0] ?? of("body")[0]);
  const label = content.eyebrow ? of("eyebrow")[0] ?? of("badge")[0] : undefined;
  if (content.eyebrow) has.eyebrow = use("eyebrow", label);
  if (content.byline) has.attribution = use("attribution", byline);
  // Without the person's photo the name starts where the photo would.
  if (has.attribution && face && !content.person) {
    const name = members[members.length - 1].box!;
    const start = Math.min(name.x, inside(px(face.box)).x);
    Object.assign(name, { w: name.w + name.x - start, x: start });
  }
  // A button is as large as its words: of a bar across the ad only its place is kept.
  const button = content.cta ? of("cta")[0] : undefined;
  if (button) {
    const box = px(button.box);
    // As wide as its own words need, which may be more than the followed ad's button took: text beside it then stops short of
    // the button that is drawn, not of the one that was read.
    const words = Math.min(0.5 * W, (content.chars.cta ?? 14) * 0.55 * 3.4 * u + 5 * u);
    const [w, h] = [Math.max(Math.min(box.w, 0.34 * W), words), Math.min(box.h, 0.09 * H)];
    const x = button.align === "right" ? box.x + box.w - w : button.align === "center" ? box.x + (box.w - w) / 2 : box.x;
    members.push({ kind: "cta", zone: button, box: inside({ x, y: box.y + (box.h - h) / 2, w, h }) });
    has.cta = true;
  }

  // Texts that stand under one another go together.
  members.sort((a, b) => a.box!.y - b.box!.y);
  const stacks: Member[][] = [];
  for (const member of members) {
    const box = member.box!;
    let home: Member[] | null = null;
    let nearest = Infinity;
    for (const stack of stacks) {
      const end = stack[stack.length - 1];
      const last = end.box!;
      const gap = box.y - (last.y + last.h);
      // A button ends its group: what stands under one belongs to something else.
      if (end.kind === "cta") continue;
      if (gap < -0.3 * last.h || gap > (member.kind === "cta" ? 0.12 : 0.1) * H || across(last, box) < 0.5 * Math.min(last.w, box.w) || gap >= nearest) continue;
      home = stack;
      nearest = gap;
    }
    if (home) home.push(member);
    else stacks.push([member]);
  }
  // A button on its own is placed, not flowed.
  const alone = stacks.find((stack) => stack.length === 1 && stack[0].kind === "cta");
  const marks: Mark[] = [];
  if (alone) stacks.splice(stacks.indexOf(alone), 1);
  const lead = stacks.find((stack) => stack.some((member) => member.kind === "headline" || member.kind === "stat"));
  if (!lead) return no("no main group");

  // What the writer wrote and the followed ad has no place for goes in the main group, where a reader looks for it.
  const after = (kinds: PartKind[], kind: PartKind) => {
    const at = Math.max(...kinds.map((name) => lead.findLastIndex((member) => member.kind === name)));
    lead.splice(at + 1, 0, { kind, zone: null, box: null });
  };
  if (content.eyebrow && !has.eyebrow) lead.unshift({ kind: "eyebrow", zone: null, box: null });
  if (content.stat && !has.label) after(["stat"], "label");
  if (content.stat && content.headline && !has.minor) after(["stat", "label"], "minor");
  if (content.body && !has.body) after(["headline", "stat", "label", "minor"], "body");
  if (content.byline && !has.attribution) after(["headline", "body"], "attribution");
  if (content.event) after(["headline", "body", "minor"], "event");
  // The card of a result takes the place of a bubble or a small card of the followed ad, or follows the line.
  const card = content.note ? of("chat_bubble")[0] ?? of("badge").find((zone) => zone !== label) ?? open("ui_shot", "device").find((zone) => areaOf(zone) < 0.2) ?? null : null;
  // With no such place it lies on the picture, at its foot, as long as no text is there; else it follows the line.
  let onPicture: Px | null = null;
  if (content.note && !card) {
    const main = shots.find((shot) => shot.kind === "picture");
    const [w, h] = [Math.min(80 * u, (main?.box.w ?? 0) * 0.86 - 4 * u), 15 * u];
    const spot = main ? { x: Math.max(pad.left, main.box.x + 4 * u), y: Math.min(H - pad.bottom, main.box.y + main.box.h - 4 * u) - h, w, h } : null;
    const taken0 = stacks.flatMap((stack) => stack.flatMap((member) => member.box ?? []));
    if (spot && main && w >= 34 * u && spot.y > main.box.y && taken0.every((box) => across(box, spot) * down(box, spot) === 0)) onPicture = spot;
    else lead.push({ kind: "note", zone: null, box: null });
  }
  if (content.cta && !has.cta && !corner0) lead.push({ kind: "cta", zone: null, box: null });
  if (content.stat && content.source && !has.source) lead.push({ kind: "source", zone: null, box: null });

  // A field of colour is drawn where no text lies half on it; a place for a picture the ad has none for stays open.
  const texts = stacks.map((stack) => union(stack.flatMap((member) => member.box ?? [])));
  const whole = (box: Px) => texts.every((text) => { const part = (across(text, box) * down(text, box)) / (text.w * text.h || 1); return part < 0.02 || part > 0.85; });
  const panels: Panel[] = [];
  for (const zone of of("decoration")) {
    if (zone.tone !== "accent" && zone.tone !== "muted") continue;
    const box = surface(zone.box);
    const edges = [box.x <= 0, box.y <= 0, box.x + box.w >= W, box.y + box.h >= H].filter(Boolean).length;
    if ((areaOf(zone) >= 0.1 || (areaOf(zone) >= 0.04 && edges >= 2)) && whole(box)) panels.push({ box, tone: zone.tone });
  }

  // The logo and a lone button, where the followed ad has them. Without a place for the logo it takes a free corner.
  const place = (box: Px): Mark["align"] => { const middle = (box.x + box.w / 2) / W; return middle < 0.4 ? "left" : middle > 0.6 ? "right" : "center"; };
  const fixed: Px[] = [];
  if (alone) fixed.push(alone[0].box!);
  if (card) fixed.push(inside(px(card.box)));
  if (onPicture) fixed.push(onPicture);
  const sign = of("logo")[0];
  const corner = (): Px => {
    const [w, h] = [24 * u, 6.4 * u];
    const spots: Px[] = [{ x: pad.left, y: pad.top, w, h }, { x: W - pad.right - w, y: pad.top, w, h }, { x: pad.left, y: H - pad.bottom - h, w, h }, { x: W - pad.right - w, y: H - pad.bottom - h, w, h }];
    return spots.find((spot) => [...texts, ...fixed].every((box) => across(box, spot) * down(box, spot) === 0)) ?? spots[0];
  };
  const logo = sign ? inside(px(sign.box)) : corner();
  let loose: Px | null = null;
  if (corner0) {
    if (!content.cta || has.cta) return null;
    const [w, h] = [30 * u, 8 * u];
    const y = H - pad.bottom - h;
    const busy = [...texts, ...fixed, logo, ...shots.filter((shot) => shot.kind === "screen").map((shot) => shot.box)];
    loose = [{ x: W - pad.right - w, y, w, h }, { x: pad.left, y, w, h }].find((spot) => busy.every((box) => across(box, spot) * down(box, spot) === 0)) ?? null;
    if (!loose) return no("no free corner for the button");
    fixed.push(loose);
  }

  // What a thing stands on: the topmost picture or field of colour that holds most of it.
  const layers: { box: Px; under: Under; screen: boolean }[] = [
    ...panels.map((panel) => ({ box: panel.box, under: panel.tone as Under, screen: false })),
    ...shots.filter((shot) => shot.kind !== "person" && shot.kind !== "chart").map((shot) => ({ box: shot.box, under: "photo" as Under, screen: shot.kind === "screen" })),
  ];
  const below = (box: Px) => layers.findLast((layer) => across(layer.box, box) * down(layer.box, box) >= 0.6 * box.w * box.h) ?? null;
  const scrims: Scrim[] = [];
  const darken = (box: Px, on: Px) => {
    const from = (box.y - on.y) / on.h;
    const to = (box.y + box.h - on.y) / on.h;
    const side = to <= 0.55 ? "top" : from >= 0.45 ? "bottom" : "all";
    const reach = side === "top" ? to : side === "bottom" ? 1 - from : 1;
    const same = scrims.find((scrim) => scrim.box === on && scrim.side === side);
    if (same) same.reach = Math.max(same.reach, reach);
    else scrims.push({ box: on, side, reach });
  };
  const standing = (box: Px): Under | null => {
    const layer = below(box);
    // Text on a brand's own screen would hide the screen and could not be read on it.
    if (layer?.screen) return null;
    if (layer?.under === "photo") darken(box, layer.box);
    return layer?.under ?? "ground";
  };

  const gapPx = 2.6 * u;
  const groups: Group[] = [];
  const outer = [...stacks.map((stack, index) => ({ box: texts[index], stack })), ...[logo, ...fixed].map((box) => ({ box, stack: null as Member[] | null }))];
  for (const [index, stack] of stacks.entries()) {
    const own = texts[index];
    const under = standing(own);
    if (!under) return no("text on a screen");
    const holder = below(own)?.box ?? null;
    // Everything else on the ad is in the way, apart from what the group stands on.
    const others: Px[] = [
      ...outer.filter((item) => item.stack !== stack).map((item) => item.box),
      ...shots.map((shot) => shot.box).filter((box) => box !== holder),
      ...panels.map((panel) => panel.box).filter((box) => box !== holder),
    ];
    const top0 = holder ? Math.max(pad.top, holder.y + (holder.y > 0 ? gapPx : 0)) : pad.top;
    const bottom0 = holder ? Math.min(H - pad.bottom, holder.y + holder.h - (holder.y + holder.h < H ? gapPx : 0)) : H - pad.bottom;
    const middle = own.y + own.h / 2;
    const beside = others.filter((box) => across(box, own) >= 0.15 * Math.min(box.w, own.w));
    const above = Math.max(top0, ...beside.filter((box) => box.y + box.h / 2 < middle && box.y + box.h <= own.y + own.h * 0.5).map((box) => box.y + box.h + gapPx));
    const under0 = Math.min(bottom0, ...beside.filter((box) => box.y + box.h / 2 >= middle && box.y >= own.y + own.h * 0.5).map((box) => box.y - gapPx));
    const slackAbove = own.y - above;
    const slackBelow = under0 - (own.y + own.h);
    // A group that stood at the foot of its room keeps its foot; any other keeps its head, also when something now ends its room early.
    let anchor: Group["anchor"] = slackBelow >= 0 && slackBelow < Math.min(0.05 * H, slackAbove * 0.5) ? "bottom" : "top";
    const main = stack.find((member) => member.kind === "headline" || member.kind === "stat" || member.kind === "minor") ?? stack[0];
    const align = main.zone?.align ?? "left";
    const leftEdge = holder ? Math.max(pad.left, holder.x + (holder.x > 0 ? gapPx : 0)) : pad.left;
    const rightEdge = holder ? Math.min(W - pad.right, holder.x + holder.w - (holder.x + holder.w < W ? gapPx : 0)) : W - pad.right;
    // How wide a part may be set: out to the next thing beside it, and never narrower than the followed ad set it.
    const widthOf = (box: Px): { x: number; w: number } => {
      const level = others.filter((other) => down(other, { ...box, h: box.h * 1.6 }) > 0);
      const stopRight = Math.min(rightEdge, ...level.filter((other) => other.x >= box.x + box.w * 0.5).map((other) => other.x - gapPx));
      const stopLeft = Math.max(leftEdge, ...level.filter((other) => other.x + other.w <= box.x + box.w * 0.5).map((other) => other.x + other.w + gapPx));
      if (align === "left") return { x: box.x, w: Math.max(box.w, stopRight - box.x) };
      if (align === "right") { const right = box.x + box.w; const w = Math.max(box.w, right - stopLeft); return { x: right - w, w }; }
      const at = box.x + box.w / 2;
      const w = Math.max(box.w, 2 * Math.min(at - stopLeft, stopRight - at));
      return { x: at - w / 2, w };
    };
    let last: Member | null = null;
    const spans: { x: number; w: number }[] = [];
    const parts: Part[] = stack.map((member) => {
      const base = member.box ?? last?.box ?? own;
      const span = widthOf(base);
      spans.push(span);
      const gap = member.box && last?.box ? clamp(member.box.y - (last.box.y + last.box.h), 1.4 * u, 6 * u) : last ? GAPS[member.kind] * u : 0;
      if (member.box) last = member;
      const zone = member.zone;
      let size = 0;
      if (member.kind !== "note" && member.kind !== "cta") {
        const [least, most, usual] = SIZES[member.kind];
        const read = zone?.size ? ((zone.size / 0.71) * Math.sqrt((H * stretch * W) / layout.ratio)) / u : usual;
        // A customer's words run long, and a poster's line is the whole ad.
        const top = member.kind === "headline" ? (quoted ? 8.4 : content.family === "poster" ? 17 : most) : most;
        size = clamp(read, member.kind === "headline" && quoted ? 4.6 : least, top) * u;
      }
      return { kind: member.kind, size, gap, width: span.w, heavy: zone?.heavy ?? false, upper: zone?.upper ?? false, tone: zone?.tone ?? (member.kind === "body" || member.kind === "source" || member.kind === "event" ? "muted" : "fg") };
    });
    const x = Math.min(...spans.map((span) => span.x));
    const w = Math.max(...spans.map((span) => span.x + span.w)) - x;
    let room: Px = anchor === "top" ? { x, y: own.y, w, h: under0 - own.y } : { x, y: above, w, h: own.y + own.h - above };
    // A short line set close to an edge, or to what stands over it, has less room than any text needs.
    // The strip it stands in is often enough. It gets all of it and stands in its middle, which is level with what stands beside it.
    if (room.h < 8 * u && under0 - above >= 8 * u) {
      room = { x, y: above, w, h: under0 - above };
      anchor = "middle";
    }
    if (room.h < 8 * u || room.w < 20 * u) return no("a group has no room");
    // The words at the smallest size still worth setting them in. Where even that does not fit, this layout is not for this ad.
    const tall = (letters: number, size: number, width: number, leading: number) => Math.max(1, Math.ceil((letters * 0.52 * size) / Math.max(width, 1))) * size * leading;
    const need = parts.reduce((sum, part, at) => {
      const least = part.kind === "headline" ? tall(content.chars.headline, Math.min(part.size, (quoted ? 4.2 : 5.4) * u), part.width, quoted ? 1.16 : 1.06)
        : part.kind === "minor" ? tall(content.chars.headline, 4 * u, part.width, 1.3)
          : part.kind === "body" ? tall(content.chars.body, 3.3 * u, Math.min(part.width, 34 * 3.3 * u), 1.36)
            : part.kind === "label" ? tall(content.chars.label, 3.8 * u, part.width, 1.12)
              : part.kind === "stat" ? Math.min(part.size, 13 * u) * 0.9
                : { eyebrow: 3.6, source: 3.2, attribution: 8.5, event: 9, note: 15, cta: 7.4 }[part.kind] * u;
      return sum + (at ? part.gap : 0) + least;
    }, 0);
    if (need > room.h * 1.06) return no(`words need ${Math.round(need)} of ${Math.round(room.h)} (${parts.map((part) => part.kind).join(" ")})`);
    groups.push({ room, anchor, align, under, parts });
  }

  for (const [kind, box] of [["logo", logo], ...(alone ? [["cta", alone[0].box!]] : []), ...(loose ? [["cta", loose]] : []), ...(card ? [["note", inside(px(card.box))]] : []), ...(onPicture ? [["note", onPicture]] : [])] as [Mark["kind"], Px][]) {
    // A card brings its own ground.
    const under = kind === "note" ? "ground" : standing(box);
    if (!under) return no("a mark on a screen");
    marks.push({ kind, box, align: place(box), under });
  }
  // A picture that stops just short of an edge, with nothing in the strip it leaves, runs to the edge. Not where it stops at
  // the margin the ad's text keeps: there it was set in the column on purpose, and a band from edge to edge is another layout.
  const kept = [...groups.map((group) => group.room), ...marks.map((mark) => mark.box)];
  const empty = (strip: Px) => kept.every((box) => across(box, strip) * down(box, strip) === 0);
  const columns = of("headline", "quote", "subhead", "body", "cta", "logo").map((zone) => px(zone.box));
  const lined = (at: number, side: "left" | "right") => columns.some((box) => Math.abs((side === "left" ? box.x : box.x + box.w) - at) <= 0.025 * W);
  for (const shot of shots) {
    if (shot.kind === "person" || shot.kind === "chart") continue;
    const box = shot.box;
    const [right, bottom] = [box.x + box.w, box.y + box.h];
    if (box.y > 0 && box.y < 0.1 * H && empty({ x: box.x, y: 0, w: box.w, h: box.y })) { box.h += box.y; box.y = 0; }
    if (bottom < H && H - bottom < 0.1 * H && empty({ x: box.x, y: bottom, w: box.w, h: H - bottom })) box.h = H - box.y;
    if (box.x > 0 && box.x < 0.1 * W && !lined(box.x, "left") && empty({ x: 0, y: box.y, w: box.x, h: box.h })) { box.w += box.x; box.x = 0; }
    if (right < W && W - right < 0.1 * W && !lined(right, "right") && empty({ x: right, y: box.y, w: W - right, h: box.h })) box.w = W - box.x;
    shot.bleed = box.x <= 0 || box.y <= 0 || box.x + box.w >= W || box.y + box.h >= H;
  }
  // Two things in one place: the reading of the followed ad was off, or its parts do not suit this ad.
  const solid = [...texts, ...marks.map((mark) => mark.box)];
  for (const [index, a] of solid.entries()) for (const b of solid.slice(index + 1)) if (across(a, b) * down(a, b) > 0.25 * Math.min(a.w * a.h, b.w * b.h)) return no("two things in one place");
  return { panels, shots, scrims, groups, marks };
}
