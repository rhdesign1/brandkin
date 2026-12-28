/*
 * A creative brief as a designer gets it, read into what a run needs: the ads it asks for, each with the words that go
 * above the picture, on it and under it, the rules for whoever builds them, and the customers' own words it allows.
 * Nothing is rewritten here: every string is the brief's, cut out of its text.
 */

/** One ad the brief asks for. Its words are the brief's own. */
export type BriefAd = {
  /** Stable within one brief: the place of its group and its own place in it. */
  id: string;
  /** Who it speaks to, as the brief heads its group; empty when the brief has no groups. */
  persona: string;
  /** What kind of ad the brief calls it: "Pain hook", "Proof (testimonial)". */
  kind: string;
  /** The text above the picture, where the platform prints the post. */
  caption: string;
  /** The words on the picture itself. */
  onImage: string;
  /** The line under the picture. */
  headline: string;
  /** The platform's button. */
  cta: string;
  /** The ad whose technique it should follow, and why. Structure only: its brand and words are never taken. */
  anchor: string;
};

export type BriefQuote = { text: string; name: string; role: string; company: string };

export type Brief = {
  title: string;
  /** What whoever builds the ads must and must not do. */
  rules: string[];
  quotes: BriefQuote[];
  /** The groups the ads come in, in the brief's order. */
  personas: string[];
  ads: BriefAd[];
};

type Field = "caption" | "onImage" | "headline" | "cta" | "anchor";

/** What a brief calls each part of an ad. The first that fits a row's label wins. */
const LABELS: [Field, RegExp][] = [
  ["caption", /^(caption|intro(ductory)? text|primary text|post (text|copy)|body copy|ad copy|copy)\b/i],
  ["onImage", /^(on[- ](the[- ])?(image|visual|creative|graphic)|image (text|copy)|visual (text|copy)|creative (text|copy)|overlay( text)?|text on (the )?image)\b/i],
  ["headline", /^((platform|link|ad) headline|headline)\b/i],
  ["cta", /^(cta( button)?|button|call[- ]to[- ]action)\b/i],
  ["anchor", /^(style (anchor|reference|note)|visual (direction|reference|note|style)|reference( ad)?|design (note|direction)|creative direction|art direction)\b/i],
];

/** A row that names a part of an ad: "Caption (intro text) | …", "Headline: …". */
function labelled(line: string): { field: Field; value: string } | null {
  const cut = line.match(/^([^|:]{2,48}?)\s*(?:\||:)\s*(.+)$/);
  if (!cut) return null;
  const label = cut[1].trim().replace(/^[-–•*]\s*/, "");
  const field = LABELS.find(([, pattern]) => pattern.test(label))?.[0];
  return field ? { field, value: cut[2].trim() } : null;
}

const heading = (line: string) => (line.startsWith("## ") ? 2 : line.startsWith("# ") ? 1 : 0);
/** "1. Head of Business" and "3) Proof (decrease)" without their number. */
const unnumbered = (text: string) => text.replace(/^#+\s*/, "").replace(/^\(?\d{1,2}[.)]\s*/, "").trim();

const RULES = /instruction|rule|guideline|requirement|do(?:'|’)?s? and don|must|whoever builds|for the designer|mandator/i;
const QUOTES = /quote|testimonial/i;
const OPEN = /^[“"„«]/;

/** A speaker written as "Name, Role, Company" over their words. */
function speaker(line: string): Pick<BriefQuote, "name" | "role" | "company"> | null {
  const parts = line.split(",").map((part) => part.trim()).filter(Boolean);
  if (parts.length < 2 || parts.length > 4 || line.length > 140 || /[.!?]$/.test(line)) return null;
  return { name: parts[0], role: parts[1], company: parts.slice(2).join(", ") };
}

/** The words between the quotation marks, without a note the brief's writer added after them. */
function quoted(line: string): string {
  const inside = line.match(/^[“"„«]\s*([\s\S]*?)\s*[”"»]/)?.[1] ?? line.replace(OPEN, "");
  return inside.trim();
}

export function parseBrief(text: string): Brief {
  const lines = text.replace(/\r\n?/g, "\n").split("\n").map((line) => line.trim());
  const title = unnumbered(lines.find(Boolean) ?? "").slice(0, 160);
  const rules: string[] = [];
  const quotes: BriefQuote[] = [];
  const personas: string[] = [];
  const ads: BriefAd[] = [];

  let section: "rules" | "quotes" | null = null;
  let persona = "";
  let by: Pick<BriefQuote, "name" | "role" | "company"> | null = null;
  let open: BriefAd | null = null;
  let group = 0;
  let place = 0;
  const close = () => {
    if (open && (open.onImage || open.caption || open.headline)) ads.push(open);
    open = null;
  };

  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index];
    if (!line) continue;
    const level = heading(line);
    if (level) {
      close();
      const name = unnumbered(line);
      section = RULES.test(name) ? "rules" : QUOTES.test(name) ? "quotes" : null;
      by = null;
      // A heading with ads under it is a group of ads; whether it is one shows only when its first ad comes.
      if (!section) persona = name;
      continue;
    }
    const part = labelled(line);
    if (part) {
      if (!open || open[part.field]) {
        // A part without a title line over it, or a part named twice, starts the next ad.
        close();
        if (persona && personas.at(-1) !== persona) { personas.push(persona); group += 1; place = 0; }
        place += 1;
        open = { id: `${group}-${place}`, persona, kind: "", caption: "", onImage: "", headline: "", cta: "", anchor: "" };
      }
      open[part.field] = part.value;
      section = null;
      continue;
    }
    // A line that is not a part: the title of the next ad, when a part follows it within two lines.
    const next = lines.slice(index + 1, index + 3).filter(Boolean)[0];
    if (next && labelled(next) && line.length <= 90) {
      close();
      if (persona && personas.at(-1) !== persona) { personas.push(persona); group += 1; place = 0; }
      place += 1;
      open = { id: `${group}-${place}`, persona, kind: unnumbered(line), caption: "", onImage: "", headline: "", cta: "", anchor: "" };
      section = null;
      continue;
    }
    if (section === "rules") {
      rules.push(line.replace(/^[-–•*]\s*/, ""));
      continue;
    }
    if (section === "quotes") {
      if (OPEN.test(line)) {
        if (by) quotes.push({ text: quoted(line), ...by });
      } else {
        by = speaker(line) ?? by;
      }
    }
  }
  close();
  return { title, rules: rules.slice(0, 30), quotes: quotes.slice(0, 40), personas, ads: ads.slice(0, 200) };
}

/** The layout a row asks for, from its own words. Only layouts that the row's words can fill are named; null leaves it to the brand's pictures. */
export type BriefShape =
  | { layout: "stat"; archetypeNo: 3; figure: string; label: string }
  | { layout: "quote"; archetypeNo: 4; text: string; name: string; role: string; company: string }
  | { layout: "ui_crop"; archetypeNo: 5 }
  | { layout: null; archetypeNo: 7 | 10 | 11 };

const FIGURE = /[+\-−]?\d[\d.,]*\s?(?:%|x|×|k|m|bn)?(?:\s*(?:→|->|to)\s*[+\-−]?\d[\d.,]*\s?(?:%|x|×|k|m|bn)?)?/i;

export function shapeOf(ad: Pick<BriefAd, "kind" | "onImage" | "anchor">): BriefShape {
  const words = ad.onImage.trim();
  // A customer's words on the picture, signed.
  const said = words.match(/^[“"„«]\s*([\s\S]+?)\s*[”"»]\s*(?:[—–-]\s*(.+))?$/);
  if (said) {
    const [name = "", role = "", ...rest] = (said[2] ?? "").split(",").map((part) => part.trim());
    return { layout: "quote", archetypeNo: 4, text: said[1], name, role, company: rest.join(", ") };
  }
  // A number that is the picture: an arrow, a percentage or a from-to at its start.
  const bare = words.replace(/^[▲▼↑↓△▽]\s*/, "");
  const figure = bare.match(FIGURE);
  const led = /^[▲▼↑↓△▽]/.test(words) || /%|→|->/.test(figure?.[0] ?? "");
  if (figure && led && bare.length <= 90 && !/[.!?]\s+\S/.test(bare.replace(FIGURE, "").replace(/[▲▼↑↓△▽]/g, "").trim().slice(0, -1) + " ")) {
    const at = bare.indexOf(figure[0]);
    const before = bare.slice(0, at).replace(/[:\s]+$/, "").trim();
    const after = bare.slice(at + figure[0].length).replace(/^[:\s.]+/, "").replace(/[.\s]+$/, "").trim();
    const label = [before, after].filter(Boolean).join(" ");
    // The arrow says which way the number went. A brief that sets one wants it seen, so it stays with the number.
    const arrow = words.match(/^[▲▼↑↓△▽]/)?.[0];
    if (label) return { layout: "stat", archetypeNo: 3, figure: `${arrow ? `${arrow} ` : ""}${figure[0].replace(/\s*(→|->)\s*/, " → ").trim()}`, label };
  }
  const told = `${ad.kind} ${ad.anchor}`;
  if (/screenshot|product (ui|screen|shot)|real product|dashboard|in[- ]app/i.test(told)) return { layout: "ui_crop", archetypeNo: 5 };
  if (/pain|problem|cost of/i.test(ad.kind)) return { layout: null, archetypeNo: 7 };
  if (/lead magnet|calculator|report|guide|ebook|webinar|download|launch|announc/i.test(ad.kind)) return { layout: null, archetypeNo: 10 };
  return { layout: null, archetypeNo: 11 };
}

const clean = (value: unknown, max: number) => (typeof value === "string" ? value.replace(/\s+/g, " ").trim().slice(0, max) : "");

/** Rows of a brief as a browser sends them back: only whole ones, cut to what an ad can hold. */
export function asBriefAds(value: unknown, most: number): BriefAd[] {
  return (Array.isArray(value) ? value : []).slice(0, most).flatMap((item, index): BriefAd[] => {
    const raw = item && typeof item === "object" ? (item as Record<string, unknown>) : {};
    const ad: BriefAd = { id: clean(raw.id, 12) || String(index + 1), persona: clean(raw.persona, 80), kind: clean(raw.kind, 80), caption: clean(raw.caption, 1500), onImage: clean(raw.onImage, 320), headline: clean(raw.headline, 200), cta: clean(raw.cta, 40), anchor: clean(raw.anchor, 320) };
    return ad.onImage || ad.headline ? [ad] : [];
  });
}
