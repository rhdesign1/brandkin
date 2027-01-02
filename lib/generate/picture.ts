import { NO_TEXT_RULE } from "@/lib/generate/layouts";
import { nearestRatio, type ImageRatio } from "@/lib/generate/providers";
import type { FamilyId, RenderParams } from "@/lib/render/families";
import { calmPart, pictureZone, type ZoneLayout } from "@/lib/render/layout";
import type { AdFormat, BrandKit, VisualStyle } from "@/lib/generate/types";

/** The picture style chosen in Brand, in words an image model follows. */
const STYLE: Record<VisualStyle["kind"], string> = {
  photography: "Natural, unposed photograph.",
  mixed: "Natural, unposed photograph.",
  "product-ui": "Natural, unposed photograph of people at work with the product; every screen faces away from the camera.",
  illustration: "Flat editorial illustration, few shapes, calm colors.",
  "3d": "Soft 3D render, matte materials, calm colors.",
};

/** How the picture is framed so the ad's words fit around it. The calm part is where the layout sets its text. */
export function framing(id: FamilyId, params: Pick<RenderParams, "anchor">): string {
  if (id === "photo_card") return "Seen from a few steps away, natural light, the people in the middle, with a calm, darker area across the top third and quiet surroundings at the bottom left.";
  if (id !== "photo_overlay") return "Close, one clear subject in the middle, calm background, natural light.";
  const calm = params.anchor === "top" ? "with a calm, darker area across the top third" : params.anchor === "middle" ? "soft and low in contrast, nothing small or busy in the middle" : "with a calm, darker area across the bottom third";
  return `Seen from a few steps away, natural light, ${calm}.`;
}

/** Width over height of the place a layout gives its picture. */
function boxRatio(id: FamilyId, params: Pick<RenderParams, "share">, format: Pick<AdFormat, "width" | "height">): number {
  const ratio = format.width / format.height;
  if (id === "photo_overlay" || id === "photo_card") return ratio;
  if (id === "split") return ratio >= 0.95 ? ratio * Math.min(params.share, 0.54) : ratio / Math.min(params.share, 0.52);
  return ratio / Math.min(0.56, Math.max(0.4, params.share));
}

/** The shape of an ad's picture. One picture serves every size of the ad, so with several sizes it is the shape between them. */
export function pictureRatio(id: FamilyId, params: Pick<RenderParams, "share">, formats: Pick<AdFormat, "width" | "height">[], places: ZoneLayout | null = null): ImageRatio {
  // In the places of a followed ad the picture has the shape of its place there.
  const place = places ? pictureZone(places)?.box : null;
  const logs = formats.map((format) => Math.log(place ? (place.w * format.width) / (place.h * format.height) : boxRatio(id, params, format)));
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

/** What the object is made to look like: a soft render for software, a studio photo for a brand that sells a thing one can hold. */
const OBJECT_LOOK = {
  render: "Soft 3D render with matte and glossy materials.",
  photo: "Photoreal studio picture with fine material detail.",
};

/** The ground an object stands on, in words an image model follows: the very colour the ad would stand on. */
export type ObjectGround = { base: string; /** The colours a gradient washes over its base. */ wash?: string[]; dark?: boolean };

/**
 * The prompt for a made object: one thing that stands for what the ad says, alone on the brand's colour, with the top of
 * the frame left calm for the ad's line. Never people, never a place, never writing.
 */
export function objectPrompt(scene: string, look: keyof typeof OBJECT_LOOK, ground: ObjectGround, accent: string | null, kit: BrandKit | null): string {
  const shown = (cleanScene(scene, kit) ?? scene).replace(/[.\s]+$/, "");
  const wash = ground.wash?.slice(0, 2) ?? [];
  return [
    OBJECT_LOOK[look],
    `${shown}.`,
    accent ? `Its colours are quiet and neutral, with one part of it in ${accent}.` : "",
    wash.length
      ? `The background is one smooth, soft gradient that fills the whole frame edge to edge: ${ground.base} washed with pale ${wash.join(" and ")}, a little deeper toward the bottom, with a soft glow behind the subject; no visible horizon.`
      : `The background is one smooth colour (${ground.base}) that fills the whole frame edge to edge${ground.dark ? ", with a faint warm glow on the floor under the subject" : ""}; the floor and the wall are the same colour, with no visible horizon.`,
    "Soft studio light from the top left and a soft shadow under the subject. One subject only, centred in the lower two thirds of the frame. The top third of the frame is empty, calm background and nothing else.",
    "No text, no letters, no numbers, no logos, no people, no hands, no screens, no frame or border.",
  ].filter(Boolean).join(" ");
}

/** The prompt for an ad's picture. `scene` comes with the ad's copy; without one it shows the buyer at work. */
export function picturePrompt(scene: string | null, id: FamilyId, params: Pick<RenderParams, "anchor">, kit: BrandKit | null, places: ZoneLayout | null = null): string {
  // In the places of a followed ad the picture stays calm where that ad sets its line on it, and is a plain close view where it sets none.
  if (places && pictureZone(places)) {
    const calm = calmPart(places);
    return picturePrompt(scene, calm ? "photo_overlay" : "split", { anchor: calm ?? "middle" }, kit);
  }
  const shown = cleanScene(scene, kit) ?? plainScene(kit);
  const notes = sentence(kit?.visual.notes, 300);
  return [STYLE[kit?.visual.kind ?? "mixed"], `${shown.replace(/[.\s]+$/, "")}.`, framing(id, params), notes ? `Look: ${notes.replace(/[.\s]+$/, "")}.` : "", NO_TEXT_RULE].filter(Boolean).join(" ");
}
