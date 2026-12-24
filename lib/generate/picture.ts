import { NO_TEXT_RULE, type AdLayout } from "@/lib/generate/layouts";
import { composeText, nearestRatio, type ImageRatio } from "@/lib/generate/providers";
import type { AdFormat, BrandKit, VisualStyle } from "@/lib/generate/types";

/** The picture style chosen in Brand, in words an image model follows. */
const STYLE: Record<VisualStyle["kind"], string> = {
  photography: "Natural, unposed photograph.",
  mixed: "Natural, unposed photograph.",
  "product-ui": "Natural, unposed photograph of people at work with the product; every screen faces away from the camera.",
  illustration: "Flat editorial illustration, few shapes, calm colors.",
  "3d": "Soft 3D render, matte materials, calm colors.",
};

/** How the picture is framed so the ad's words fit around it. */
export function framing(layout: AdLayout): string {
  return layout === "photo"
    ? "Seen from a few steps away, natural light, with a calm, darker area across the bottom third."
    : "Close, one clear subject in the middle, calm background, natural light.";
}

/** Width over height of the place a layout gives its picture. */
function boxRatio(layout: AdLayout, format: Pick<AdFormat, "width" | "height">): number {
  const ratio = format.width / format.height;
  if (layout === "photo") return ratio;
  if (layout === "split") return ratio >= 1.05 ? ratio / 2 : ratio / 0.52;
  return ratio / 0.45;
}

/** The shape of an ad's picture. One picture serves every size of the ad, so with several sizes it is the shape between them. */
export function pictureRatio(layout: AdLayout, formats: Pick<AdFormat, "width" | "height">[]): ImageRatio {
  const logs = formats.map((format) => Math.log(boxRatio(layout, format)));
  return nearestRatio(Math.exp(logs.reduce((sum, value) => sum + value, 0) / Math.max(1, logs.length)));
}

const sentence = (text: string | null | undefined, max: number) => (text ?? "").replace(/\s+/g, " ").trim().slice(0, max);

function soldTo(kit: BrandKit | null): { what: string; who: string; problem: string } {
  const business = kit?.business;
  return {
    what: sentence(business?.summary || kit?.category || kit?.tagline, 260),
    who: sentence(business?.buyers.slice(0, 2).map((item) => item.name).join(", ") || kit?.audience, 140),
    problem: sentence(business?.problem, 200),
  };
}

/** What the picture shows when no model describes it: the buyer at work, never an object that stands for something. */
export function plainScene(kit: BrandKit | null): string {
  const { what, who, problem } = soldTo(kit);
  return `${who || "A small team"} at work in their real workplace, in the middle of a busy moment${problem ? `. The situation: ${problem}` : what ? `. Their work: ${what}` : ""}`;
}

/** A model's scene as one clean line: no quotes around it, no brand name an image model would try to write. */
export function cleanScene(text: string | null | undefined, kit: BrandKit | null): string | null {
  let line = (text ?? "").replace(/\s+/g, " ").replace(/^["'“”\s]+|["'“”\s]+$/g, "").trim();
  if (kit?.name) line = line.replace(new RegExp(`(?<![\\p{L}\\p{N}])${kit.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\p{L}\\p{N}])`, "gu"), "the product");
  return line.length >= 20 ? line.slice(0, 420) : null;
}

/** The headline becomes a scene first: an image model alone answers a claim like "196% higher response rates" with a random object. */
async function describeScene(headline: string, layout: AdLayout, kit: BrandKit | null): Promise<string | null> {
  const { what, who, problem } = soldTo(kit);
  const answer = await composeText(
    [
      "You brief a photographer for one B2B ad. Answer with the picture only: one or two plain sentences, at most 45 words.",
      "Show a moment the buyer lives through that makes the headline clear to someone who does not read it: who is there, where, what they are doing, and the one or two everyday objects that tell the story.",
      "Real people at real work, or the real tools of that work. Never a symbol, a metaphor, an abstract shape, a stone, a sphere or an empty room.",
      "Nothing in the picture carries writing: screens face away, papers are out of focus. No brand names and no logos.",
    ].join(" "),
    [`Headline: ${headline}`, what ? `What is sold: ${what}` : "", who ? `Who buys it: ${who}` : "", problem ? `Their problem: ${problem}` : "", `Framing: ${framing(layout)}`].filter(Boolean).join("\n"),
    { task: "copy", thinking: "LOW", timeoutMs: 8_000 },
  ).catch(() => null);
  return cleanScene(answer?.text, kit);
}

/** The prompt for an ad's picture, made from what the ad says. Without a headline yet, from what the brand does. */
export async function picturePrompt(headline: string | null, layout: AdLayout, kit: BrandKit | null): Promise<string> {
  const scene = (headline ? await describeScene(headline, layout, kit) : null) ?? plainScene(kit);
  const notes = sentence(kit?.visual.notes, 300);
  return [STYLE[kit?.visual.kind ?? "mixed"], `${scene.replace(/[.\s]+$/, "")}.`, framing(layout), notes ? `Look: ${notes.replace(/[.\s]+$/, "")}.` : "", NO_TEXT_RULE].filter(Boolean).join(" ");
}
