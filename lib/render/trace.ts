/**
 * Runs in the page that shows a finished ad and says what is on it, piece by piece, in the order it is painted. Handed to
 * that page as text, so it uses nothing from outside itself. lib/render/svg.ts writes the pieces as a drawing.
 */

export type Rect = { x: number; y: number; w: number; h: number };
/** top left, top right, bottom right, bottom left */
export type Radii = [number, number, number, number];
export type Shadow = { x: number; y: number; blur: number; spread: number; color: string };
export type Clip = Rect & { radii: Radii };
export type Piece =
  | ({ kind: "box"; name: string; radii: Radii; fill: string | null; /** CSS layers, the top one first. */ gradients: string[]; border: { width: number; color: string } | null; shadows: Shadow[]; turn: number } & Rect)
  | ({ kind: "line"; name: string; color: string } & Rect)
  | { kind: "text"; name: string; family: string; weight: number; size: number; spacing: number; color: string; lines: { text: string; x: number; y: number; w: number }[] }
  | ({ kind: "image"; name: string; src: string; clips: Clip[] } & Rect)
  | ({ kind: "drawing"; name: string; markup: string; view: Rect } & Rect)
  /** Something with no plain shape. It is photographed: the element with everything in it, or only its own ground. */
  | ({ kind: "shot"; name: string; id: string; whole: boolean } & Rect);

export function traceAd(root: HTMLElement): Piece[] {
  const frame = root.getBoundingClientRect();
  const pieces: Piece[] = [];
  const canvas = document.createElement("canvas").getContext("2d")!;
  let shots = 0;
  const at = (rect: DOMRect): Rect => ({ x: rect.x - frame.x, y: rect.y - frame.y, w: rect.width, h: rect.height });
  const seen = (color: string) => color !== "transparent" && !/,\s*0\)$|\/\s*0\)$/.test(color);
  const layersOf = (value: string) => {
    const out: string[] = [];
    let depth = 0;
    let from = 0;
    for (let index = 0; index <= value.length; index += 1) {
      if (value[index] === "(") depth += 1;
      else if (value[index] === ")") depth -= 1;
      else if (index === value.length || (value[index] === "," && depth === 0)) {
        out.push(value.slice(from, index).trim());
        from = index + 1;
      }
    }
    return out.filter(Boolean);
  };
  const radiiOf = (style: CSSStyleDeclaration, box: Rect): Radii => {
    const most = Math.min(box.w, box.h) / 2;
    const one = (value: string) => Math.min(most, value.endsWith("%") ? (parseFloat(value) / 100) * box.w : parseFloat(value) || 0);
    return [one(style.borderTopLeftRadius), one(style.borderTopRightRadius), one(style.borderBottomRightRadius), one(style.borderBottomLeftRadius)];
  };
  const shoot = (element: HTMLElement, name: string, whole: boolean) => {
    const id = String((shots += 1));
    element.dataset.cut = id;
    pieces.push({ kind: "shot", name, id, whole, ...at(element.getBoundingClientRect()) });
  };
  /** Places around an element that cut it: those it really reaches out of, or whose round corners it could touch. */
  const clipsOf = (element: HTMLElement, box: Rect): Clip[] => {
    const clips: Clip[] = [];
    for (let parent = element.parentElement; parent && parent !== root; parent = parent.parentElement) {
      const style = getComputedStyle(parent);
      if (style.overflowX === "visible") continue;
      const own = at(parent.getBoundingClientRect());
      const radii = radiiOf(style, own);
      const inside = box.x >= own.x - 0.5 && box.y >= own.y - 0.5 && box.x + box.w <= own.x + own.w + 0.5 && box.y + box.h <= own.y + own.h + 0.5;
      if (!inside || radii.some((radius) => radius > 0)) clips.push({ ...own, radii });
    }
    return clips.filter((clip) => clip.w < frame.width - 0.5 || clip.h < frame.height - 0.5);
  };
  const nameOf = (element: HTMLElement) => element.dataset.zone || element.dataset.role || element.dataset.what || "";

  const texts = (element: HTMLElement, style: CSSStyleDeclaration) => {
    const nodes = [...element.childNodes].filter((node): node is Text => node.nodeType === 3 && Boolean(node.nodeValue));
    if (!nodes.some((node) => node.nodeValue!.trim())) return;
    canvas.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
    const ascent = canvas.measureText("Hg").fontBoundingBoxAscent;
    const lines: { text: string; x: number; y: number; w: number; top: number }[] = [];
    const range = document.createRange();
    for (const node of nodes) {
      let offset = 0;
      for (const char of node.nodeValue!) {
        range.setStart(node, offset);
        range.setEnd(node, (offset += char.length));
        const rect = range.getClientRects()[0];
        if (!rect) continue;
        const last = lines[lines.length - 1];
        const blank = !char.trim();
        if (!last || Math.abs(rect.top - last.top) > rect.height * 0.4) {
          // A space at a line's start or end is not drawn.
          if (!blank) lines.push({ text: char, x: rect.left - frame.left, y: rect.top - frame.top + ascent, w: rect.width, top: rect.top });
        } else {
          last.text += blank ? " " : char;
          if (!blank) last.w = rect.right - frame.left - last.x;
        }
      }
    }
    const upper = style.textTransform === "uppercase";
    pieces.push({
      kind: "text", name: nameOf(element) || nameOf(element.closest<HTMLElement>("[data-zone],[data-role],[data-logo]") ?? element) || "text",
      family: style.fontFamily, weight: Number(style.fontWeight) || 400, size: parseFloat(style.fontSize), spacing: parseFloat(style.letterSpacing) || 0, color: style.color,
      lines: lines.map(({ text, x, y, w }) => ({ text: (upper ? text.toUpperCase() : text).trimEnd(), x, y, w })),
    });
  };

  const picture = (image: HTMLImageElement, style: CSSStyleDeclaration, box: Rect) => {
    const pad = [style.paddingTop, style.paddingRight, style.paddingBottom, style.paddingLeft].map((value, side) => (parseFloat(value) || 0) + (parseFloat([style.borderTopWidth, style.borderRightWidth, style.borderBottomWidth, style.borderLeftWidth][side]) || 0));
    const place: Rect = { x: box.x + pad[3], y: box.y + pad[0], w: box.w - pad[1] - pad[3], h: box.h - pad[0] - pad[2] };
    const shape = image.naturalWidth / image.naturalHeight || 1;
    let { w, h } = place;
    if (style.objectFit === "cover" || style.objectFit === "contain") {
      const wide = style.objectFit === "cover" ? shape > w / h : shape < w / h;
      if (wide) w = h * shape;
      else h = w / shape;
    }
    const [px, py] = style.objectPosition.split(" ").map((value) => (parseFloat(value) || 0) / 100);
    const drawn: Rect = { x: place.x + (place.w - w) * px, y: place.y + (place.h - h) * py, w, h };
    const radii = radiiOf(style, box);
    const own = style.objectFit === "cover" || radii.some((radius) => radius > 0) ? [{ ...box, radii }] : [];
    const clips = [...own, ...clipsOf(image, drawn)].filter((clip) => clip.w < frame.width - 0.5 || clip.h < frame.height - 0.5);
    pieces.push({ kind: "image", name: image.dataset.what || "picture", src: image.currentSrc || image.src, clips, ...drawn });
  };

  const walk = (element: Element) => {
    if (element instanceof SVGSVGElement) {
      const box = at(element.getBoundingClientRect());
      const view = element.viewBox.baseVal;
      pieces.push({ kind: "drawing", name: "icon", markup: element.innerHTML, view: view?.width ? { x: view.x, y: view.y, w: view.width, h: view.height } : { x: 0, y: 0, w: box.w, h: box.h }, ...box });
      return;
    }
    if (!(element instanceof HTMLElement)) return;
    const style = getComputedStyle(element);
    if (style.display === "none" || style.visibility === "hidden") return;
    if (element.dataset.shot !== undefined) return shoot(element, element.dataset.shot || "picture", true);
    let box = at(element.getBoundingClientRect());
    let turn = 0;
    if (style.transform !== "none") {
      const matrix = new DOMMatrix(style.transform);
      turn = (Math.atan2(matrix.b, matrix.a) * 180) / Math.PI;
      box = { x: box.x + box.w / 2 - element.offsetWidth / 2, y: box.y + box.h / 2 - element.offsetHeight / 2, w: element.offsetWidth, h: element.offsetHeight };
    }
    const name = nameOf(element) ? `${nameOf(element)} ground` : element === root || (box.w >= frame.width - 1 && box.h >= frame.height - 1) ? "background" : "panel";
    const fill = seen(style.backgroundColor) ? style.backgroundColor : null;
    const gradients = style.backgroundImage === "none" ? [] : layersOf(style.backgroundImage);
    const plain = gradients.every((layer) => /^linear-gradient\(/.test(layer)) && !/repeating/.test(style.backgroundImage) && (style.backgroundSize === "auto" || !gradients.length) && style.maskImage === "none";
    const sides = [style.borderTopWidth, style.borderRightWidth, style.borderBottomWidth, style.borderLeftWidth].map((value) => parseFloat(value) || 0);
    const even = sides.every((side) => side === sides[0]) && sides[0] > 0 && seen(style.borderTopColor);
    const shadows = style.boxShadow === "none" ? [] : layersOf(style.boxShadow).filter((layer) => !/inset/.test(layer)).map((layer): Shadow => {
      const color = layer.match(/^(rgba?\([^)]*\)|#\w+|color\([^)]*\))/)?.[0] ?? "rgba(0, 0, 0, 0.1)";
      const [x = 0, y = 0, blur = 0, spread = 0] = layer.replace(color, "").trim().split(/\s+/).map(parseFloat);
      return { x, y, blur, spread, color };
    });
    if (box.w > 0 && box.h > 0) {
      if (gradients.length && !plain) shoot(element, name, false);
      else if (fill || gradients.length || even) pieces.push({ kind: "box", name, radii: radiiOf(style, box), fill, gradients, border: even ? { width: sides[0], color: style.borderTopColor } : null, shadows, turn, ...box });
      if (!even) {
        if (sides[0] && seen(style.borderTopColor)) pieces.push({ kind: "line", name: "line", color: style.borderTopColor, x: box.x, y: box.y, w: box.w, h: sides[0] });
        if (sides[2] && seen(style.borderBottomColor)) pieces.push({ kind: "line", name: "line", color: style.borderBottomColor, x: box.x, y: box.y + box.h - sides[2], w: box.w, h: sides[2] });
      }
    }
    if (element instanceof HTMLImageElement) return picture(element, style, box);
    texts(element, style);
    for (const child of element.children) walk(child);
  };
  walk(root);
  return pieces;
}
