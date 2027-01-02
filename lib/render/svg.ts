import { cleanFamily, googleFamily } from "@/lib/generate/font-stack";
import type { Clip, Piece, Radii, Rect, Shadow } from "@/lib/render/trace";

/*
 * A finished ad as a drawing Figma opens as layers: texts stay texts in the brand's font, panels stay shapes, pictures stay
 * pictures. Only what Figma reads is used: attributes instead of styles, its own way of writing a shadow, one name per layer.
 */

const n = (value: number) => String(Math.round(value * 100) / 100);
const esc = (text: string) => text.replace(/[&<>"]/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[char]!).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "");

/** A CSS colour as the two things SVG wants: a colour and how much of it. */
export function paint(css: string): { color: string; opacity: number } {
  const rgb = css.match(/^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)(?:\s*[,/]\s*([\d.]+%?))?\s*\)$/);
  const hex = (values: number[]) => `#${values.map((value) => Math.max(0, Math.min(255, Math.round(value))).toString(16).padStart(2, "0")).join("")}`;
  const share = (value: string | undefined) => (value === undefined ? 1 : value.endsWith("%") ? parseFloat(value) / 100 : Number(value));
  if (rgb) return { color: hex(rgb.slice(1, 4).map(Number)), opacity: share(rgb[4]) };
  const srgb = css.match(/^color\(srgb\s+([\d.e-]+)\s+([\d.e-]+)\s+([\d.e-]+)(?:\s*\/\s*([\d.]+%?))?\s*\)$/);
  if (srgb) return { color: hex(srgb.slice(1, 4).map((value) => Number(value) * 255)), opacity: share(srgb[4]) };
  return { color: /^#[0-9a-f]{3,8}$/i.test(css) ? css : "#000000", opacity: 1 };
}

const filled = (css: string, name: "fill" | "stroke" = "fill") => {
  const { color, opacity } = paint(css);
  return `${name}="${color}"${opacity < 1 ? ` ${name}-opacity="${n(opacity)}"` : ""}`;
};

function outline(box: Rect, [a, b, c, d]: Radii): string {
  const { x, y, w, h } = box;
  if (a === b && b === c && c === d) return `<rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}"${a ? ` rx="${n(a)}"` : ""}`;
  const turn = (radius: number, to: string) => (radius ? `A${n(radius)} ${n(radius)} 0 0 1 ${to}` : "");
  return `<path d="M${n(x + a)} ${n(y)}H${n(x + w - b)}${turn(b, `${n(x + w)} ${n(y + b)}`)}V${n(y + h - c)}${turn(c, `${n(x + w - c)} ${n(y + h)}`)}H${n(x + d)}${turn(d, `${n(x)} ${n(y + h - d)}`)}V${n(y + a)}${turn(a, `${n(x + a)} ${n(y)}`)}Z"`;
}

const SIDES: Record<string, number> = { "to top": 0, "to right": 90, "to bottom": 180, "to left": 270 };

/** A computed CSS linear gradient over a box, or null when it is written in a way this does not read. */
export function linear(css: string, box: Rect, id: string): string | null {
  const inner = css.match(/^linear-gradient\((.*)\)$/s)?.[1];
  if (!inner) return null;
  const parts = inner.split(/,(?![^(]*\))/).map((part) => part.trim());
  const first = parts[0].match(/^(-?[\d.]+)deg$/)?.[1] ?? SIDES[parts[0]];
  const corner = first === undefined && /^to /.test(parts[0]);
  if (corner) return null;
  const angle = ((Number(first ?? 180) % 360) * Math.PI) / 180;
  const stops = (first === undefined ? parts : parts.slice(1)).map((part) => part.match(/^((?:rgba?|color)\([^)]*\)|#\w+)(?:\s+(-?[\d.]+)(%|px))?$/));
  if (stops.length < 2 || stops.some((stop) => !stop)) return null;
  const long = Math.abs(box.w * Math.sin(angle)) + Math.abs(box.h * Math.cos(angle));
  const places = stops.map((stop) => (stop![2] === undefined ? null : stop![3] === "px" ? Number(stop![2]) / long : Number(stop![2]) / 100));
  places[0] ??= 0;
  places[places.length - 1] ??= 1;
  for (let index = 1; index < places.length; index += 1) {
    if (places[index] !== null) continue;
    let next = index;
    while (places[next] === null) next += 1;
    places[index] = places[index - 1]! + (places[next]! - places[index - 1]!) / (next - index + 1);
  }
  const [cx, cy, dx, dy] = [box.x + box.w / 2, box.y + box.h / 2, (Math.sin(angle) * long) / 2, (-Math.cos(angle) * long) / 2];
  const colors = stops.map((stop, index) => {
    const { color, opacity } = paint(stop![1]);
    return `<stop offset="${n(places[index]!)}" stop-color="${color}"${opacity < 1 ? ` stop-opacity="${n(opacity)}"` : ""}/>`;
  });
  return `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${n(cx - dx)}" y1="${n(cy - dy)}" x2="${n(cx + dx)}" y2="${n(cy + dy)}">${colors.join("")}</linearGradient>`;
}

/** Drop shadows the way Figma writes them itself, so it takes them back as effects. */
function shade(id: string, box: Rect, shadows: Shadow[]): string {
  const room = Math.max(...shadows.map((item) => item.blur * 2 + Math.abs(item.x) + Math.abs(item.y)));
  const steps = [...shadows].reverse().map((item, index, all) => {
    const { color, opacity } = paint(item.color);
    const [r, g, b] = [1, 3, 5].map((from) => n(parseInt(color.slice(from, from + 2), 16) / 255));
    return `<feColorMatrix in="SourceAlpha" type="matrix" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 127 0" result="hardAlpha"/><feOffset dx="${n(item.x)}" dy="${n(item.y)}"/><feGaussianBlur stdDeviation="${n(item.blur / 2)}"/><feColorMatrix type="matrix" values="0 0 0 0 ${r} 0 0 0 0 ${g} 0 0 0 0 ${b} 0 0 0 ${n(opacity)} 0"/><feBlend mode="normal" in2="${index ? `effect${index}_dropShadow` : "BackgroundImageFix"}" result="effect${index + 1}_dropShadow"/>${index === all.length - 1 ? `<feBlend mode="normal" in="SourceGraphic" in2="effect${index + 1}_dropShadow" result="shape"/>` : ""}`;
  });
  return `<filter id="${id}" x="${n(box.x - room)}" y="${n(box.y - room)}" width="${n(box.w + room * 2)}" height="${n(box.h + room * 2)}" filterUnits="userSpaceOnUse" color-interpolation-filters="sRGB"><feFlood flood-opacity="0" result="BackgroundImageFix"/>${steps.join("")}</filter>`;
}

/** The font a text is set in, by the name a designer has it under. */
export function familyName(css: string): string {
  const first = css.split(",")[0].trim().replace(/^["']|["']$/g, "");
  return googleFamily(cleanFamily(first.replace(/ uploaded( text)?$/, "")));
}

const CUTS: Record<number, string> = { 100: "Thin", 200: "ExtraLight", 300: "Light", 500: "Medium", 600: "SemiBold", 800: "ExtraBold", 900: "Black" };

/**
 * Figma reads only regular and bold from a weight, but it knows a font by its file name too: "Inter-SemiBold". Everything
 * else goes on to the family after it, with the weight beside it.
 */
export function fontNames(css: string, weight: number): string {
  const family = familyName(css);
  const cut = CUTS[Math.round(weight / 100) * 100];
  return cut ? `${family.replace(/\s+/g, "")}-${cut}, ${family}` : family;
}

const NAMES: Record<string, string> = { headline: "Headline", body: "Body", cta: "Button", "stat.figure": "Number", "stat.label": "Number, meaning", "stat.source": "Source", eyebrow: "Label", "quote.name": "Name", "quote.role": "Role" };
const plainName = (name: string) => NAMES[name] ?? NAMES[name.replace(/ ground$/, "")]?.concat(" shape") ?? name.replace(/[._]/g, " ").replace(/\b\d+\b/g, (digit) => String(Number(digit) + 1)).replace(/^./, (char) => char.toUpperCase());

const PLAIN = /<(?!\/?(?:svg|g|path|rect|circle|ellipse|line|polyline|polygon|defs|linearGradient|radialGradient|stop|clipPath|mask|title|desc)\b|!--|\?xml|!DOCTYPE)/i;
let drawn = 0;

/** A logo that is itself a simple drawing, ready to be put in as shapes. Null for one with texts, styles, scripts or links: that one becomes a picture. */
export function plainDrawing(svg: string): { markup: string; view: Rect } | null {
  if (svg.length > 200_000 || PLAIN.test(svg) || /\son\w+\s*=|href|javascript:|<!ENTITY|currentColor|var\(|class\s*=/i.test(svg)) return null;
  const found = svg.match(/<svg\b([^>]*)>([\s\S]*)<\/svg>/i);
  if (!found) return null;
  const attribute = (name: string) => found[1].match(new RegExp(`(?:^|\\s)${name}\\s*=\\s*["']([^"']*)["']`, "i"))?.[1];
  const view = (attribute("viewBox") ?? `0 0 ${parseFloat(attribute("width") ?? "")} ${parseFloat(attribute("height") ?? "")}`).trim().split(/[\s,]+/).map(Number);
  if (view.length !== 4 || view.some((value) => !Number.isFinite(value)) || view[2] <= 0 || view[3] <= 0) return null;
  const mine = `logo${(drawn = (drawn + 1) % 100_000)}-`;
  const inner = found[2].replace(/<!--[\s\S]*?-->/g, "").replace(/\bid\s*=\s*(["'])([^"']+)\1/g, (_, quote, id) => `id=${quote}${mine}${id}${quote}`).replace(/url\(\s*["']?#([^)"']+)["']?\s*\)/g, (_, id) => `url(#${mine}${id})`);
  // What the drawing says about itself as a whole goes to a group. SVG fills with black where nothing is said.
  const own = ["fill", "stroke", "stroke-width", "stroke-linecap", "stroke-linejoin", "fill-rule", "clip-rule"].flatMap((name) => { const value = attribute(name); return value || name === "fill" ? [`${name}="${esc(value ?? "#000000")}"`] : []; });
  return { markup: `<g ${own.join(" ")}>${inner}</g>`, view: { x: view[0], y: view[1], w: view[2], h: view[3] } };
}

export type Shots = Record<string, string>;

/** `shots` holds a picture for each piece that has no plain shape, by its id. */
export function drawing(pieces: Piece[], size: { width: number; height: number }, shots: Shots, title: string): string {
  const defs: string[] = [];
  const body: string[] = [];
  const used = new Map<string, number>();
  let ids = 0;
  const def = (write: (id: string) => string | null) => {
    const id = `d${(ids += 1)}`;
    const made = write(id);
    if (made) defs.push(made);
    return made ? id : null;
  };
  const name = (raw: string) => {
    const label = plainName(raw);
    const count = (used.get(label) ?? 0) + 1;
    used.set(label, count);
    return `id="${esc(count > 1 ? `${label} ${count}` : label)}"`;
  };
  const cut = (inner: string, clips: Clip[]) => clips.reduce((markup, clip) => `<g clip-path="url(#${def((id) => `<clipPath id="${id}">${outline(clip, clip.radii)}/></clipPath>`)})">${markup}</g>`, inner);

  for (const piece of pieces) {
    if (piece.kind === "box") {
      const shape = outline(piece, piece.radii);
      const turn = piece.turn ? ` transform="rotate(${n(piece.turn)} ${n(piece.x + piece.w / 2)} ${n(piece.y + piece.h / 2)})"` : "";
      const shadow = piece.shadows.length ? ` filter="url(#${def((id) => shade(id, piece, piece.shadows))})"` : "";
      const layers = [...(piece.fill ? [filled(piece.fill)] : []), ...[...piece.gradients].reverse().flatMap((css) => {
        const id = def((own) => linear(css, piece, own));
        return id ? [`fill="url(#${id})"`] : [];
      })];
      layers.forEach((fill, index) => body.push(`${shape} ${name(piece.name)} ${fill}${turn}${index ? "" : shadow}/>`));
      if (piece.border) {
        const { width, color } = piece.border;
        const inset = { x: piece.x + width / 2, y: piece.y + width / 2, w: piece.w - width, h: piece.h - width };
        body.push(`${outline(inset, piece.radii.map((radius) => Math.max(0, radius - width / 2)) as Radii)} ${name(`${piece.name.replace(/ ground$/, "")} border`)} fill="none" ${filled(color, "stroke")} stroke-width="${n(width)}"${turn}/>`);
      }
    } else if (piece.kind === "line") {
      body.push(`<rect ${name(piece.name)} x="${n(piece.x)}" y="${n(piece.y)}" width="${n(piece.w)}" height="${n(piece.h)}" ${filled(piece.color)}/>`);
    } else if (piece.kind === "text") {
      const spans = piece.lines.map((line) => `<tspan x="${n(line.x)}" y="${n(line.y)}">${esc(line.text)}</tspan>`).join("");
      body.push(`<text ${name(piece.name)} xml:space="preserve" ${filled(piece.color)} font-family="${esc(fontNames(piece.family, piece.weight))}" font-size="${n(piece.size)}" font-weight="${Math.round(piece.weight / 100) * 100}" letter-spacing="${Math.round((piece.spacing / piece.size) * 10_000) / 10_000}em">${spans}</text>`);
    } else if (piece.kind === "drawing") {
      const scale = Math.min(piece.w / piece.view.w, piece.h / piece.view.h);
      const [x, y] = [piece.x + (piece.w - piece.view.w * scale) / 2 - piece.view.x * scale, piece.y + (piece.h - piece.view.h * scale) / 2 - piece.view.y * scale];
      body.push(`<g ${name(piece.name)} fill="none" transform="translate(${n(x)} ${n(y)}) scale(${Math.round(scale * 10_000) / 10_000})">${piece.markup}</g>`);
    } else {
      const src = piece.kind === "shot" ? shots[piece.id] : piece.src;
      if (!src) continue;
      body.push(cut(`<image ${name(piece.name)} x="${n(piece.x)}" y="${n(piece.y)}" width="${n(piece.w)}" height="${n(piece.h)}" preserveAspectRatio="none" href="${esc(src)}" xlink:href="${esc(src)}"/>`, piece.kind === "image" ? piece.clips : []));
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${size.width}" height="${size.height}" viewBox="0 0 ${size.width} ${size.height}" fill="none"><title>${esc(title)}</title>${defs.length ? `<defs>${defs.join("")}</defs>` : ""}${body.join("\n")}</svg>`;
}
