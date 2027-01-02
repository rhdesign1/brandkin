"use client";

const EVENT = "adkin-open-ad";

/** Opens an ad on the page in view. False when that page does not hold it: follow the link then. `id` is as in Ask Adkin: `radar-<id>` for a competitor's ad. */
export function openHere(id: string): boolean {
  return !window.dispatchEvent(new CustomEvent(EVENT, { detail: id, cancelable: true }));
}

/** A page with ads opens them for the chat. `open` returns whether it has that ad. */
export function onOpenAd(open: (id: string) => boolean): () => void {
  function listen(event: Event) {
    if (open(String((event as CustomEvent<string>).detail))) event.preventDefault();
  }
  window.addEventListener(EVENT, listen);
  return () => window.removeEventListener(EVENT, listen);
}
