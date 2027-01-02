import sharp from "sharp";
import { storedPicture } from "@/lib/blueprint/picture";
import { askFor, BLUEPRINT_RULES, BLUEPRINT_SCHEMA, readBlueprint } from "@/lib/blueprint/shape";
import { askClaude, claudeModels, claudeReady, imageBlock } from "@/lib/claude";
import { mainColour } from "@/lib/radar/colour";
import { cleanDescription, readAdStructure } from "@/lib/radar/structure";
import type { RadarAd, RadarStructure } from "@/lib/radar/types";

/**
 * A competitor's ad read from its picture into the same blueprint the library's ads have. What comes back is codes, boxes and
 * a description checked to hold none of the ad's brand, wording or numbers. Its picture goes to the model that reads it, never
 * to one that writes or draws an ad.
 */

export const readable = (ad: Pick<RadarAd, "storageKey" | "mediaType">) => Boolean(ad.storageKey) && ad.mediaType !== "video";

export async function readRadarPicture(ad: RadarAd, timeoutMs = 60_000): Promise<RadarStructure | null> {
  if (!claudeReady() || !readable(ad)) return null;
  const picture = await storedPicture({ storageKey: ad.storageKey }).catch(() => null);
  if (!picture) return null;
  const colour = await sharp(picture.bytes).resize(48, 48, { fit: "fill" }).removeAlpha().toColourspace("srgb").raw().toBuffer().then(mainColour).catch(() => null);
  const { value, problem } = await askClaude({ model: claudeModels().radarReader, system: BLUEPRINT_RULES, content: [imageBlock(picture.bytes), { type: "text", text: askFor(picture) }], schema: BLUEPRINT_SCHEMA, effort: "low", maxTokens: 10_000 }, { timeoutMs })
    .catch((error) => ({ value: null, problem: error instanceof Error ? error.message : "no answer" }));
  const read = value ? readBlueprint(value, picture, { company: ad.company, texts: [ad.headline, ad.introText] }) : null;
  if (!read?.blueprint) {
    console.error("[radar] an ad's picture could not be read:", read?.problem ?? problem);
    return null;
  }
  const { blueprint } = read;
  return {
    archetypeNo: blueprint.archetypeNo,
    hookType: blueprint.copy.hookType,
    layout: blueprint.layoutCode,
    textDensity: blueprint.density,
    ctaType: null,
    visualDescription: cleanDescription(blueprint.visual.brief, ad),
    blueprint,
    colour,
  };
}

/** From its picture when it has one and there is time, else from its text. Both start at once, so the text costs no extra wait. */
export async function readRadarAd(ad: RadarAd, waitMs: number): Promise<RadarStructure> {
  const text = readAdStructure(ad);
  const seen = await Promise.race([readRadarPicture(ad, waitMs), new Promise<null>((resolve) => setTimeout(() => resolve(null), waitMs))]);
  return seen ?? text;
}
