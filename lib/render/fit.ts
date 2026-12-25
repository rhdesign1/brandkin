/**
 * Runs in the page that shows an ad: in the browser for a preview, in Chromium for an export. Both functions are handed to
 * that page as text, so they use nothing from outside themselves.
 *
 * Markup: [data-fit-box] has a size of its own and holds one [data-fit-inner]; every [data-fit] text inside may shrink from
 * data-size to data-min, in pixels of the ad.
 */

/** Makes every text fit its place by stepping its size down, never by cutting it. Returns how many places are still too small. */
export function fitAd(root: HTMLElement): number {
  let over = 0;
  for (const box of root.querySelectorAll<HTMLElement>("[data-fit-box]")) {
    const inner = box.querySelector<HTMLElement>("[data-fit-inner]");
    if (!inner) continue;
    const texts = [...box.querySelectorAll<HTMLElement>("[data-fit]")].filter((text) => text.closest("[data-fit-box]") === box);
    for (const text of texts) text.style.fontSize = `${text.dataset.size}px`;
    const style = getComputedStyle(box);
    const pads = parseFloat(style.paddingTop) + parseFloat(style.paddingBottom);
    const tooBig = () => inner.offsetHeight > box.clientHeight - pads + 1 || inner.scrollWidth > inner.clientWidth + 1 || texts.some((text) => text.scrollWidth > text.clientWidth + 1);
    for (let step = 0; step < 60 && tooBig(); step += 1) {
      let moved = false;
      for (const text of texts) {
        const size = parseFloat(text.style.fontSize);
        const next = Math.max(Number(text.dataset.min), size * 0.965);
        if (next < size - 0.01) {
          text.style.fontSize = `${next}px`;
          moved = true;
        }
      }
      if (!moved) break;
    }
    const left = tooBig();
    box.dataset.over = left ? "yes" : "";
    if (left) over += 1;
  }
  return over;
}

export type SeenText = { role: string; text: string; size: number; weight: number; color: string; font: string; rect: { x: number; y: number; w: number; h: number } };
export type SeenAd = {
  /** Places whose text does not fit even at its smallest. */
  over: number;
  texts: SeenText[];
  /** Pictures that did not load, by what they are. */
  broken: string[];
  /** The brand's logo, or its name set as text where it has none. */
  logo: { shown: boolean; rect: { x: number; y: number; w: number; h: number } | null };
  /** How it was laid out: in the places of the ad it follows ("zones"), or as its family. */
  drawn: string;
};

/** What is really on the ad once it is drawn, in pixels of the ad. */
export function seeAd(root: HTMLElement): SeenAd {
  const frame = root.getBoundingClientRect();
  const scale = frame.width / root.offsetWidth || 1;
  const rectOf = (rect: DOMRect) => ({ x: (rect.x - frame.x) / scale, y: (rect.y - frame.y) / scale, w: rect.width / scale, h: rect.height / scale });
  const texts = [...root.querySelectorAll<HTMLElement>("[data-role]")].filter((element) => element.textContent?.trim()).map((element) => {
    const style = getComputedStyle(element);
    const range = document.createRange();
    range.selectNodeContents(element);
    // As wide as the words, as tall as their lines: letters' own boxes reach past a tight line.
    const words = rectOf(range.getBoundingClientRect());
    const box = rectOf(element.getBoundingClientRect());
    return { role: element.dataset.role ?? "", text: element.textContent ?? "", size: parseFloat(style.fontSize), weight: Number(style.fontWeight) || 400, color: style.color, font: style.fontFamily, rect: { x: words.x, y: box.y, w: words.w, h: box.h } };
  });
  const logo = root.querySelector<HTMLElement>("[data-logo]");
  return {
    over: root.querySelectorAll('[data-over="yes"]').length,
    texts,
    broken: [...root.querySelectorAll("img")].filter((image) => !image.complete || !image.naturalWidth).map((image) => image.dataset.what || "picture"),
    logo: { shown: Boolean(logo && !(logo instanceof HTMLImageElement && !logo.naturalWidth)), rect: logo ? rectOf(logo.getBoundingClientRect()) : null },
    drawn: root.dataset.drawn ?? "",
  };
}
