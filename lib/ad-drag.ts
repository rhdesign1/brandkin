import type { DragEvent } from "react";

/** Ads from the library can be dragged into Ask Adkin; this is the drag payload's type. */
export const AD_DRAG_TYPE = "application/x-adkin-ad";

/** What a run needs to know about an ad it builds on. Of the ad itself only its structure goes to the generator. */
export type AdSource = {
  id: string;
  company: string;
  storageKey: string | null;
  /** The file the card already shows, when there is one: the chat reuses it instead of asking for another size. */
  thumb?: string;
  archetypeNo: number | null;
  hookType: string | null;
  layout: string | null;
  visualElements: string | null;
  visualDescription: string | null;
};

/** Start dragging a library ad towards the chat. */
export function startAdDrag(event: DragEvent, ad: AdSource) {
  const media = (event.currentTarget as HTMLElement | null)?.querySelector<HTMLImageElement | HTMLVideoElement>("img, video");
  const shown = media ? media.currentSrc || media.getAttribute("src") || "" : "";
  const payload: AdSource = {
    id: ad.id,
    thumb: shown || undefined,
    company: ad.company,
    storageKey: ad.storageKey,
    archetypeNo: ad.archetypeNo,
    hookType: ad.hookType,
    layout: ad.layout,
    visualElements: ad.visualElements,
    visualDescription: ad.visualDescription,
  };
  event.dataTransfer.setData(AD_DRAG_TYPE, JSON.stringify(payload));
  event.dataTransfer.effectAllowed = "copy";
}

/** Is a library ad being dragged here? Its content can only be read once it is dropped. */
export function holdsAd(event: DragEvent): boolean {
  return event.dataTransfer.types.includes(AD_DRAG_TYPE);
}

export function droppedAd(event: DragEvent): AdSource | null {
  try {
    const ad = JSON.parse(event.dataTransfer.getData(AD_DRAG_TYPE) || "null") as AdSource | null;
    return ad?.id ? ad : null;
  } catch {
    return null;
  }
}
