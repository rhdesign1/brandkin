import { askJudge } from "@/lib/generate/judge";

/*
 * What each picture of a brand's site is, and whether an ad could show it. A model looks at all of them at once, so it
 * can tell the product's screen from a stock photo beside it and the best shot of a thing from the others.
 */

export const VISUAL_KINDS = ["product_ui", "product_photo", "hero_photo", "customer_logo", "person_photo", "illustration", "junk"] as const;
export type VisualKind = (typeof VISUAL_KINDS)[number];

export type Reading = {
  kind: VisualKind;
  title: string;
  feature: string;
  tone: "light" | "dark" | "transparent";
  bakedText: boolean;
  /** The part worth showing alone, as shares of the picture. */
  focus: { x: number; y: number; w: number; h: number } | null;
  quality: number;
};

const RULES = `You sort the pictures found on one company's website for a tool that builds that company's ads. The ads may show the company's own pictures, and nothing is worse in an ad than a picture that says nothing about the product. Judge each picture for that use.

kind
- product_ui: a screen of the company's software, or a part of one: an app window, a dashboard, a card, a chat, a form. Also a clean mockup of it on a device, seen straight on with nothing else in the picture. A photo of a person holding or using a device is hero_photo, however clearly its screen reads. Some pictures are parts of the company's web page photographed as they stood: such a part is product_ui only when it shows the product at work, not when it is a block of the page's own text, a menu, a pricing table, a question list or a form to sign up.
- product_photo: a photo or render of the physical product itself.
- hero_photo: a photo or scene made for this brand that shows its product in use or its world, and could carry an ad.
- illustration: a drawing, diagram or 3D graphic made for this brand.
- customer_logo: the logo of a customer or partner, or a row of them.
- person_photo: a portrait of one real person, such as a customer who is quoted or a member of the team.
- junk: everything an ad should not show. Generic stock photos of offices, laptops, handshakes and smiling teams. A list or grid of other companies' names and logos, such as integrations. Decorative gradients, blobs and textures. Badges, award seals, app-store buttons, ratings. Blog and article covers. Collages too small to read. Anything blurry, cropped by accident, watermarked or plainly low in craft. A screenshot of the whole web page.

title: what the picture shows, in at most eight plain words. Never read out small text from it.
feature: the part or use of the product it shows, in one to three words, or empty.
tone: light or dark by its own ground; transparent when it has none and would sit on any colour.
bakedText: true when a headline or other marketing words are set into the picture itself. Words inside a product's screen do not count.
left, top, right, bottom: the part worth showing alone when the picture is cropped, in thousandths of its width and height. For a screen, the one area that reads at a glance. The whole picture is 0, 0, 1000, 1000.
quality: 1 to 10, how good a picture it is for an ad of this company. 8 and up: sharp, well made, says something about the product by itself. 6 or 7: usable. 5 and under: do not use. Junk is 1 to 3.

Answer for every picture, in the order given. n is the picture's number.`;

const SCHEMA = {
  type: "object",
  properties: {
    pictures: {
      type: "array",
      items: {
        type: "object",
        properties: {
          n: { type: "integer" },
          kind: { type: "string", enum: [...VISUAL_KINDS] },
          title: { type: "string" },
          feature: { type: "string" },
          tone: { type: "string", enum: ["light", "dark", "transparent"] },
          bakedText: { type: "boolean" },
          left: { type: "integer" },
          top: { type: "integer" },
          right: { type: "integer" },
          bottom: { type: "integer" },
          quality: { type: "integer" },
        },
        required: ["n", "kind", "title", "feature", "tone", "bakedText", "left", "top", "right", "bottom", "quality"],
        additionalProperties: false,
      },
    },
  },
  required: ["pictures"],
  additionalProperties: false,
};

const line = (value: unknown, max: number) => (typeof value === "string" ? value.replace(/\s+/g, " ").trim().slice(0, max) : "");

/** The model's answer as readings, one for each picture it was shown. A picture it left out, or answered badly for, has none. */
export function readAnswer(value: unknown, count: number): (Reading | null)[] {
  const rows = Array.isArray((value as { pictures?: unknown })?.pictures) ? (value as { pictures: Record<string, unknown>[] }).pictures : [];
  const out: (Reading | null)[] = Array.from({ length: count }, () => null);
  for (const row of rows) {
    const at = Number(row?.n) - 1;
    const kind = VISUAL_KINDS.find((name) => name === row?.kind);
    const quality = Number(row?.quality);
    if (!Number.isInteger(at) || at < 0 || at >= count || !kind || !Number.isFinite(quality)) continue;
    const [left, top, right, bottom] = [row.left, row.top, row.right, row.bottom].map((edge) => Math.min(1, Math.max(0, Number(edge) / 1000)));
    const whole = [left, top, right, bottom].every(Number.isFinite) && right - left >= 0.12 && bottom - top >= 0.12;
    out[at] = {
      kind,
      title: line(row.title, 90),
      feature: line(row.feature, 40),
      tone: row.tone === "dark" || row.tone === "transparent" ? row.tone : "light",
      bakedText: row.bakedText === true,
      // A focus that is the whole picture says nothing.
      focus: whole && (right - left < 0.97 || bottom - top < 0.97) ? { x: left, y: top, w: Math.round((right - left) * 1000) / 1000, h: Math.round((bottom - top) * 1000) / 1000 } : null,
      quality: Math.min(10, Math.max(1, Math.round(quality))),
    };
  }
  return out;
}

/** Looks at the pictures, each a small JPEG, and says what every one is. */
export async function classifyVisuals(pictures: Buffer[], company: string, about: string): Promise<{ readings: (Reading | null)[]; usd: number; by: string | null; problem: string | null }> {
  if (!pictures.length) return { readings: [], usd: 0, by: null, problem: null };
  const text = `The company: ${company || "not known"}.${about ? ` What it does: ${about}` : ""}\n${pictures.length} pictures follow in order, numbered from 1.`;
  const answer = await askJudge({ role: "reader", system: RULES, text, images: pictures, schema: SCHEMA, effort: "low", maxTokens: 12_000 }, { timeoutMs: 150_000 }).catch((error: unknown) => ({ value: null, problem: error instanceof Error ? error.message : "No answer", usd: 0, by: "" }));
  if (!answer?.value) return { readings: pictures.map(() => null), usd: answer?.usd ?? 0, by: answer?.by || null, problem: answer?.problem ?? "No model is there to look at the pictures." };
  return { readings: readAnswer(answer.value, pictures.length), usd: answer.usd, by: answer.by || null, problem: null };
}
