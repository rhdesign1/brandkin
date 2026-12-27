import type { FamilyId } from "@/lib/render/families";

/*
 * A brand's own pictures in its ads: its product screens, its product photos, its own scenes and drawings. An ad shows one
 * as it is. No picture is made up to stand in for them: a made photo of people at work says nothing about the product.
 */

/** A photo or drawing of the brand's, as an ad may show it. */
export type BrandPicture = {
  src: string;
  width: number;
  height: number;
  /** The part that must stay in view when the picture is cropped. */
  focus: { x: number; y: number; w: number; h: number } | null;
  label: string;
  feature: string;
  kind: "photo" | "illustration";
};

/** Pictures made by an image model are off unless someone turns them on. */
export const madePictures = (env: Record<string, string | undefined> = process.env): boolean => env.MADE_PICTURES === "on";

/**
 * One ad in four shows a made picture of a single object that stands for what the ad says, on the brand's own colour:
 * never people, never an office. On unless someone turns it off.
 */
export const madeObjects = (env: Record<string, string | undefined> = process.env): boolean => env.MADE_OBJECTS !== "off";

/** Layouts whose picture runs edge to edge: it is enlarged the most, so it has to be the largest file. */
const EDGE_TO_EDGE: FamilyId[] = ["photo_overlay", "photo_card"];

/**
 * A picture whose subject takes up most of it (a phone held up with its screen full of words, a laptop's screen) leaves
 * no calm place for a line set over it. It stands beside the words instead.
 */
export const filled = (picture: Pick<BrandPicture, "focus">): boolean => Boolean(picture.focus && picture.focus.w * picture.focus.h >= 0.6);

/** The brand's pictures a layout can show: sharp enough for it, and with room for the line where the line goes over them. */
export function picturesFor(id: FamilyId, pictures: BrandPicture[]): BrandPicture[] {
  const over = EDGE_TO_EDGE.includes(id);
  const least = over ? 900 : 560;
  return pictures.filter((picture) => Math.min(picture.width, picture.height) >= least && !(over && filled(picture)));
}

/** A whole app window: large and wide, with more on it than an ad can show readably. A captured part of a page is compact. */
export const wholeWindow = (screen: { width: number; height: number }): boolean => screen.width >= 1400 && screen.width / Math.max(1, screen.height) >= 1.2;

export type Visuals = { screens: { src: string; label: string; feature?: string; width?: number; height?: number }[]; pictures: BrandPicture[] };

/** What a layout that has a picture becomes for this brand: itself with one of the brand's pictures, a layout its pictures or screens can fill, or type alone. */
export function pictured(id: FamilyId, stock: Visuals, made = madePictures()): FamilyId {
  if (picturesFor(id, stock.pictures).length) return id;
  if (picturesFor("split", stock.pictures).length) return "split";
  if (stock.screens.length) return "ui_crop";
  if (made) return id;
  return id === "photo_overlay" ? "poster" : "headline";
}

export type KeyedVisual = { key: string; kind: "screen" | "picture"; label: string; feature: string; src: string; /** A whole app window: the ad shows one part of it up close. */ whole?: boolean };

/** Short keys for the brand's pictures, so the plan can name one: S for a product screen, V for a photo or drawing. */
export function visualKeys(stock: Visuals): KeyedVisual[] {
  return [
    ...stock.screens.slice(0, 8).map((screen, index) => ({ key: `S${index + 1}`, kind: "screen" as const, label: screen.label, feature: screen.feature ?? "", src: screen.src, ...(screen.width && screen.height && wholeWindow({ width: screen.width, height: screen.height }) ? { whole: true } : {}) })),
    ...stock.pictures.slice(0, 8).map((picture, index) => ({ key: `V${index + 1}`, kind: "picture" as const, label: picture.label, feature: picture.feature, src: picture.src })),
  ];
}

/** Which of the brand's pictures a layout shows, if any. */
export function shownBy(id: FamilyId, picture: boolean, stock: Visuals): "screen" | "picture" | null {
  if (id === "ui_crop") return stock.screens.length ? "screen" : null;
  return picture && picturesFor(id, stock.pictures).length ? "picture" : null;
}

/** The brand's picture for one ad: the one the plan named when the layout can show it, else each in turn. */
export function pictureFor(id: FamilyId, stock: Visuals, index: number, wanted: string | null = null): BrandPicture | null {
  const fit = picturesFor(id, stock.pictures);
  if (!fit.length) return null;
  const named = wanted ? visualKeys(stock).find((item) => item.key === wanted && item.kind === "picture") : null;
  return fit.find((picture) => picture.src === named?.src) ?? fit[index % fit.length];
}

/** The point of a picture that stays in view however it is cropped. */
export const focalOf = (picture: BrandPicture): { x: number; y: number } | null => (picture.focus ? { x: Math.round((picture.focus.x + picture.focus.w / 2) * 100) / 100, y: Math.round((picture.focus.y + picture.focus.h / 2) * 100) / 100 } : null);

/** The frame a screen stands in: a phone's screen in a phone, never in a browser window, and a wide screen never in a phone. */
export function fitFrame<Frame extends string>(frame: Frame, screen: { width: number; height: number }): Frame | "phone" | "card" {
  const tall = screen.height / Math.max(1, screen.width);
  if (tall >= 1.7) return "phone";
  return frame === "phone" && tall < 1.2 ? "card" : frame;
}
