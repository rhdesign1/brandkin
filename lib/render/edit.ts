import { asExtras, designOf, type AdDesign, type AdExtras } from "@/lib/render/design";
import { defaultParams, FAMILIES, FAMILY_IDS, type FamilyId, type RenderParams, type Slot } from "@/lib/render/families";
import type { GeneratedVariant } from "@/lib/generate/types";

/*
 * Every text of an ad as something a person can change. A zone is named by its place: "headline", "items.2",
 * "table.rows.0.us". The drawing marks each text with the same name, so a click on the ad finds its field.
 */

export type EditField = { id: string; label: string; value: string; long?: boolean };
export type EditGroup = { title: string | null; fields: EditField[] };

/** The lists of an ad and how many of their rows its layout shows at most. */
const ROWS = { lines: 3, table: 5, points: 5, tiles: 4, messages: 4 };

const partOf = (extras: AdExtras, slot: Slot): unknown => (slot === "before_after" ? extras.before && extras.after : slot === "items" || slot === "details" ? extras.items ?? extras.details : extras[slot]);

/** The texts this ad shows, grouped the way they stand on it. */
export function editGroups(variant: GeneratedVariant): EditGroup[] {
  const { family, extras } = designOf(variant);
  const { body, cta } = FAMILIES[family];
  const field = (id: string, label: string, value: string | undefined, long = false): EditField => ({ id, label, value: value ?? "", ...(long ? { long } : {}) });
  const main: EditField[] = [];
  const groups: EditGroup[] = [{ title: null, fields: main }];
  const group = (title: string, fields: EditField[]) => { groups.push({ title, fields }); };
  const { stat, quote, note, before, after, table, items, details, messages, event, post, eyebrow, chart } = extras;

  if ((family === "announcement" || family === "cover") && eyebrow !== undefined) main.push(field("eyebrow", "Small label", eyebrow));
  if (family === "stat" && stat) {
    // With words on what the number measures, the headline stands under them and says what it means for the buyer.
    const both = Boolean(stat.label && variant.headline && variant.headline !== stat.label);
    main.push(field("stat.figure", "Number", stat.figure), field("stat.label", both ? "What it measures" : "What it means", stat.label || variant.headline, true), ...(both ? [field("headline", "What it means", variant.headline, true)] : []), field("stat.source", "Source", stat.source));
  }
  else main.push(field("headline", family === "quote" ? "Quote" : "Headline", variant.headline, family === "quote" || variant.headline.length > 60));
  if (body) main.push(field("body", "Body", variant.body, true));
  // The card takes the button's place.
  if (cta && !(family === "photo_card" && note)) main.push(field("cta", "Button", variant.cta));

  if (chart && FAMILIES[family].picture) group("Chart", [field("chart.figure", "Number", chart.figure), field("chart.label", "What it measures", chart.label), field("chart.base", "The level line", chart.base)]);
  switch (family) {
    case "quote":
      if (quote) group("Who said it", [field("quote.name", "Name", quote.name), field("quote.role", "Role", quote.role), field("quote.company", "Company", quote.company)]);
      break;
    case "photo_card":
      if (note) group("Card", [field("note.title", "Title", note.title), field("note.detail", "Detail", note.detail)]);
      break;
    case "before_after":
      if (before && after) for (const [key, side, title] of [["before", before, "Before"], ["after", after, "After"]] as const) {
        group(title, [field(`${key}.label`, "Title", side.label), ...side.lines.slice(0, ROWS.lines).map((line, index) => field(`${key}.lines.${index}`, `Point ${index + 1}`, line))]);
      }
      break;
    case "comparison":
      if (table) {
        group("Columns", [field("table.us", "You", table.us), field("table.them", "The other way", table.them)]);
        table.rows.slice(0, ROWS.table).forEach((row, index) => group(`Row ${index + 1}`, [field(`table.rows.${index}.label`, "Compared", row.label), field(`table.rows.${index}.us`, "You", row.us), field(`table.rows.${index}.them`, "The other way", row.them)]));
      }
      break;
    case "checklist":
      if (items || details) group("Points", items ? items.slice(0, ROWS.points).map((item, index) => field(`items.${index}`, `Point ${index + 1}`, item)) : details!.map((item, index) => field(`details.${index}.title`, `Point ${index + 1}`, item.title)));
      break;
    case "grid":
      if (details) details.slice(0, details.length < 4 ? 2 : ROWS.tiles).forEach((item, index) => group(`Tile ${index + 1}`, [field(`details.${index}.title`, "Title", item.title), field(`details.${index}.detail`, "Detail", item.detail)]));
      else if (items) group("Tiles", items.slice(0, items.length < 4 ? 2 : ROWS.tiles).map((item, index) => field(`items.${index}`, `Tile ${index + 1}`, item)));
      break;
    case "announcement":
    case "cover":
      if (event) group("Details", [...(family === "cover" ? [field("event.title", "Title on the cover", event.title)] : []), field("event.when", "When", event.when), field("event.where", "Where", event.where)]);
      break;
    case "chat":
      messages?.slice(0, ROWS.messages).forEach((message, index) => group(`Message ${index + 1}`, [field(`messages.${index}.name`, "Name", message.name), field(`messages.${index}.text`, "Text", message.text, true)]));
      break;
    case "post":
      if (post) group("Posted by", [field("post.name", "Name", post.name), field("post.role", "Role", post.role)]);
      break;
  }
  return groups;
}

export const editFields = (variant: GeneratedVariant): EditField[] => editGroups(variant).flatMap((group) => group.fields);

function put(value: unknown, path: string[], next: string): unknown {
  const [key, ...rest] = path;
  if (key === undefined) return next;
  if (Array.isArray(value)) return value.map((item, index) => (String(index) === key ? put(item, rest, next) : item));
  return { ...(value as Record<string, unknown>), [key]: put((value as Record<string, unknown> | undefined)?.[key], rest, next) };
}

/** The ad with one of its texts changed. */
export function withField(variant: GeneratedVariant, id: string, value: string): Partial<GeneratedVariant> {
  if (id === "body" || id === "cta") return { [id]: value };
  const design = designOf(variant);
  if (id === "headline") {
    if (!variant.quoteBy && design.family !== "quote") return { headline: value };
    // A customer's words changed are no longer theirs: the card then signs with the logo.
    return { headline: value, quoteBy: undefined, design: { ...design, extras: { ...design.extras, quote: undefined }, media: { ...design.media, person: undefined } } };
  }
  const next: AdDesign = { ...design, extras: put(design.extras, id.split("."), value) as AdExtras };
  // Another number is not the one that was verified.
  if (id === "stat.figure" || id === "chart.figure") delete next.proofs;
  return { design: next };
}

/** The ad with another of its headlines. The one it had stays among them. */
export function withLine(variant: GeneratedVariant, line: string): Partial<GeneratedVariant> {
  const lines = variant.lines?.map((other) => (other === line ? variant.headline : other));
  const design = designOf(variant);
  return { ...withField(variant, design.family === "stat" && !design.extras.stat?.label ? "stat.label" : "headline", line), headline: line, lines };
}

/**
 * Once a field is left: an emptied row goes away, and a text its layout cannot stand without comes back as it was.
 * Null when nothing has to change.
 */
export function settled(variant: GeneratedVariant, id: string, before: string): Partial<GeneratedVariant> | null {
  if (id === "body" || id === "cta") return null;
  if (id === "headline") return variant.headline.trim() ? null : withField(variant, id, before);
  const design = designOf(variant);
  const clean = asExtras(design.extras);
  if (FAMILIES[design.family].slots.some((slot) => slot !== "eyebrow" && partOf(design.extras, slot) && !partOf(clean, slot))) return withField(variant, id, before);
  return JSON.stringify(clean) === JSON.stringify(design.extras) ? null : { design: { ...design, extras: clean } };
}

/** What a person changed, by zone. Null when nothing. Kept with the ad's log, so later ads can learn from it. */
export function editDiff(start: GeneratedVariant, now: GeneratedVariant): Record<string, { from: unknown; to: unknown }> | null {
  const diff: Record<string, { from: unknown; to: unknown }> = {};
  const texts = (variant: GeneratedVariant) => new Map(editFields(variant).map((item) => [item.id, item.value]));
  const [was, is] = [texts(start), texts(now)];
  for (const id of new Set([...was.keys(), ...is.keys()])) if ((was.get(id) ?? "") !== (is.get(id) ?? "")) diff[id] = { from: was.get(id) ?? "", to: is.get(id) ?? "" };
  if (JSON.stringify(start.colors) !== JSON.stringify(now.colors)) diff.colors = { from: start.colors, to: now.colors };
  const [old, own] = [designOf(start), designOf(now)];
  if (old.family !== own.family) diff.layout = { from: old.family, to: own.family };
  for (const key of ["ground", "align"] as const) if (old.params[key] !== own.params[key]) diff[key] = { from: old.params[key], to: own.params[key] };
  return Object.keys(diff).length ? diff : null;
}

/** Whether a layout can hold what this ad already has, with nothing new to write or to draw. */
export function canDraw(id: FamilyId, variant: GeneratedVariant): boolean {
  const design = designOf(variant);
  if (id === design.family) return true;
  const family = FAMILIES[id];
  const { extras, media } = design;
  if (id === "quote" || design.family === "quote" || id === "post" || design.family === "post") return false;
  if (family.slots.some((slot) => slot !== "eyebrow" && !partOf(extras, slot))) return false;
  if (id === "ui_crop" && !media.screen) return false;
  if (id === "lockup" && !media.partner) return false;
  if (id === "logo_wall" && (media.customers?.length ?? 0) < 3) return false;
  if (family.picture && !variant.imageUrl && (id === "photo_overlay" || id === "photo_card" || !variant.icons?.length)) return false;
  // The number is the ad: in a layout without it, only the words after it would be left.
  if (design.family === "stat" && !variant.headline.includes(extras.stat?.figure ?? "")) return false;
  return variant.headline.trim().split(/\s+/).length <= family.words + 2;
}

export const layoutsFor = (variant: GeneratedVariant): FamilyId[] => FAMILY_IDS.filter((id) => canDraw(id, variant));

/** The same ad in another layout. The ground the person sees stays, unless the ad had none of its own. */
export function inLayout(variant: GeneratedVariant, family: FamilyId): Partial<GeneratedVariant> {
  const design = designOf(variant);
  if (family === design.family) return {};
  const photo = FAMILIES[design.family].picture && !["split", "stack"].includes(design.family);
  // Another layout is the person's choice: the places of the followed ad go with the old one.
  const { layout: _places, ...rest } = design;
  return { layout: family, design: { ...rest, family, params: { ...defaultParams(family), ...(photo ? {} : { ground: design.params.ground }), upper: design.params.upper } } };
}

/** Layouts whose ground or alignment is not the person's to choose: a photo, or a fixed set. */
export const hasGround = (family: FamilyId) => family !== "photo_overlay" && family !== "photo_card" && family !== "post";
export const hasAlign = (family: FamilyId) => !["photo_card", "quote", "checklist", "cover", "chat", "post"].includes(family);

export function withParams(variant: GeneratedVariant, next: Partial<Pick<RenderParams, "ground" | "align">>): Partial<GeneratedVariant> {
  const design = designOf(variant);
  // Where the texts stand is set by the places of the followed ad. A person who sets it themselves gets the family's own layout.
  const { layout: _places, ...rest } = design;
  return { design: { ...(next.align && next.align !== design.params.align ? rest : design), params: { ...design.params, ...next } } };
}
