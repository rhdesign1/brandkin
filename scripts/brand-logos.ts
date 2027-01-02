/**
 * Makes the app-icon tile of each library brand: the brand's own colour edge to edge with its logo in the middle, 192 px,
 * so it stays sharp at 48 px on any screen. Run it when brands are added:
 *
 *   npx tsx scripts/brand-logos.ts                 every brand in data/brand-names.json
 *   npx tsx scripts/brand-logos.ts Attio Ramp      only these
 *
 * For each brand it reads the home page of its site (components/brand-mark.tsx knows the domain), takes the largest icon the
 * site offers (apple-touch-icon, web manifest, SVG favicon, then Google's copy of the favicon) and composes the tile:
 *
 * - an icon that is already a coloured square is used as it is;
 * - a coloured badge on white or nothing (a disc with the logo cut out of it) is grown to the edges;
 * - a bare logo is drawn in white, or in black on a light colour, on a tile of the logo's own colour.
 *
 * It writes public/brand-logos/<slug>.webp and the list data/brand-logos.json (brand: its colour). A brand whose site
 * gives nothing usable is left out and the app shows its initial.
 */
import fs from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { brandName, brandSlug } from "../lib/brands";
import { companyDomain } from "../components/brand-mark";

const ROOT = path.resolve(__dirname, "..");
const OUT = path.join(ROOT, "public", "brand-logos");
const LIST = path.join(ROOT, "data", "brand-logos.json");
const NAMES = path.join(ROOT, "data", "brand-names.json");
const MARK_FILES = path.join(ROOT, "data", "brand-marks");
const SIZE = 192;
const UA = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36";

type Found = { url: string; kind: "touch" | "manifest" | "svg" | "png" | "google"; size: number; tint?: string };
type Entry = { color: string; from: string; how: "tile" | "badge" | "mark"; px: number };

async function get(url: string, ms = 12000): Promise<{ ok: boolean; type: string; body: Buffer; url: string }> {
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), ms);
  try {
    const response = await fetch(url, { headers: { "user-agent": UA, accept: "text/html,image/*,*/*" }, redirect: "follow", signal: abort.signal });
    const body = Buffer.from(await response.arrayBuffer());
    return { ok: response.ok, type: response.headers.get("content-type") ?? "", body, url: response.url || url };
  } catch {
    return { ok: false, type: "", body: Buffer.alloc(0), url };
  } finally {
    clearTimeout(timer);
  }
}

function attr(tag: string, name: string): string {
  const match = tag.match(new RegExp(`${name}\\s*=\\s*("([^"]*)"|'([^']*)'|([^\\s>]+))`, "i"));
  return match ? (match[2] ?? match[3] ?? match[4] ?? "") : "";
}

function sizeOf(sizes: string): number {
  const all = [...sizes.matchAll(/(\d+)x(\d+)/gi)].map((match) => Number(match[1]));
  return all.length ? Math.max(...all) : 0;
}

/** The icons a site names in its head and its manifest, largest first within each kind. */
async function iconsOf(domain: string): Promise<Found[]> {
  const found: Found[] = [];
  let page = await get(`https://${domain}/`);
  if (!page.ok && !domain.startsWith("www.")) page = await get(`https://www.${domain}/`);
  const base = page.ok ? page.url : `https://${domain}/`;
  const abs = (href: string) => {
    try { return new URL(href.replace(/&amp;/g, "&"), base).toString(); } catch { return ""; }
  };
  if (page.ok && /html/i.test(page.type)) {
    const html = page.body.toString("utf8");
    for (const tag of html.match(/<link\b[^>]*>/gi) ?? []) {
      const rel = attr(tag, "rel").toLowerCase();
      const href = abs(attr(tag, "href"));
      if (!href || href.startsWith("data:")) continue;
      const size = sizeOf(attr(tag, "sizes"));
      const type = attr(tag, "type").toLowerCase();
      if (rel.includes("mask-icon")) found.push({ url: href, kind: "svg", size: 512, tint: /^#[0-9a-f]{6}$/i.test(attr(tag, "color")) ? attr(tag, "color") : undefined });
      else if (rel.includes("apple-touch-icon")) found.push({ url: href, kind: "touch", size: size || 180 });
      else if (rel.includes("icon") && (type.includes("svg") || /\.svg(\?|$)/i.test(href))) found.push({ url: href, kind: "svg", size: 512 });
      else if (rel.includes("icon") && !/\.ico(\?|$)/i.test(href)) found.push({ url: href, kind: "png", size: size || 32 });
      else if (rel === "manifest") {
        const manifest = await get(href, 8000);
        if (!manifest.ok) continue;
        try {
          const json = JSON.parse(manifest.body.toString("utf8")) as { icons?: { src?: string; sizes?: string; purpose?: string }[] };
          for (const icon of json.icons ?? []) {
            if (!icon.src || /\.ico(\?|$)/i.test(icon.src)) continue;
            let src = "";
            try { src = new URL(icon.src, manifest.url).toString(); } catch { continue; }
            found.push({ url: src, kind: /\.svg(\?|$)/i.test(src) ? "svg" : "manifest", size: sizeOf(icon.sizes ?? "") || 192 });
          }
        } catch {
          // A manifest that is not JSON names no icons.
        }
      }
    }
  }
  if (!found.some((icon) => icon.kind === "touch" || icon.kind === "manifest" || icon.kind === "svg")) {
    // The head names no app icon: the usual addresses are tried before the small favicon.
    const origin = new URL(base).origin;
    for (const [file, kind, size] of [["apple-touch-icon.png", "touch", 180], ["android-chrome-512x512.png", "manifest", 512], ["android-chrome-192x192.png", "manifest", 192], ["favicon.svg", "svg", 512], ["apple-touch-icon-precomposed.png", "touch", 180]] as const) {
      found.push({ url: `${origin}/${file}`, kind, size });
    }
  }
  found.push({ url: `https://www.google.com/s2/favicons?domain=${encodeURIComponent(domain)}&sz=256`, kind: "google", size: 64 });
  // An app icon (touch, manifest) is drawn to stand alone as a square; a favicon is the logo at its smallest.
  const rank = (icon: Found) => (icon.kind === "touch" || icon.kind === "manifest" ? (icon.size >= 150 ? 4 : 2) : icon.kind === "svg" ? 3 : icon.kind === "png" ? (icon.size >= 96 ? 2 : 1) : 0);
  return found.sort((a, b) => rank(b) - rank(a) || Math.min(b.size, 512) - Math.min(a.size, 512));
}

type Pixels = { data: Buffer; px: number };

/** The icon as SIZE x SIZE RGBA, whole and centred; px is how wide the source was. */
async function read(body: Buffer): Promise<Pixels | null> {
  try {
    const image = sharp(body, { density: 400 });
    const meta = await image.metadata();
    if (!meta.width || !meta.height) return null;
    const data = await image.resize(SIZE, SIZE, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } }).ensureAlpha().raw().toBuffer();
    return { data, px: meta.format === "svg" ? 512 : Math.min(meta.width, meta.height) };
  } catch {
    return null;
  }
}

const hex = (r: number, g: number, b: number) => `#${[r, g, b].map((value) => Math.round(value).toString(16).padStart(2, "0")).join("")}`;
const isWhite = (r: number, g: number, b: number) => Math.min(r, g, b) > 236;
const luma = (r: number, g: number, b: number) => (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;

/** The commonest colour among the pixels given, as an average of its 16-step bin. */
function dominant(pixels: [number, number, number][]): [number, number, number] | null {
  const bins = new Map<number, { n: number; r: number; g: number; b: number }>();
  for (const [r, g, b] of pixels) {
    const key = ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4);
    const bin = bins.get(key) ?? { n: 0, r: 0, g: 0, b: 0 };
    bin.n++; bin.r += r; bin.g += g; bin.b += b;
    bins.set(key, bin);
  }
  let best: { n: number; r: number; g: number; b: number } | null = null;
  for (const bin of bins.values()) if (!best || bin.n > best.n) best = bin;
  return best ? [best.r / best.n, best.g / best.n, best.b / best.n] : null;
}

/** How much finer than the tile a smoothed shape is worked out. */
const FINE = 4;

/**
 * The outline of a logo taken from a small icon, smoothed. Enlarged four times, every pixel of the source is a step on a
 * curve, and a hard edge drawn along it is jagged (Robin, 2 Jan 2027). The shape is enlarged further, softened by a little
 * over half a source pixel, which is as much as the source knows, and cut where it is half covered. SIZE * FINE across.
 */
async function smooth(cover: Float32Array, px: number): Promise<Buffer> {
  const wide = SIZE * FINE;
  const grey = Buffer.alloc(SIZE * SIZE);
  for (let spot = 0; spot < grey.length; spot++) grey[spot] = Math.round(255 * Math.min(1, Math.max(0, cover[spot])));
  // Nothing lies past the edge of the source. Said outright, or a logo that touches the edge is softened against itself
  // and grows a hook there.
  const pad = 64, all = wide + 2 * pad;
  const large = await sharp(grey, { raw: { width: SIZE, height: SIZE, channels: 1 } }).resize(wide, wide, { kernel: "cubic" }).extractChannel(0).raw().toBuffer();
  const set = Buffer.alloc(all * all);
  for (let y = 0; y < wide; y++) large.copy(set, (y + pad) * all + pad, y * wide, (y + 1) * wide);
  const soft = await sharp(await sharp(set, { raw: { width: all, height: all, channels: 1 } }).blur((wide / px) * 0.62).extractChannel(0).raw().toBuffer(), { raw: { width: all, height: all, channels: 1 } })
    .extract({ left: pad, top: pad, width: wide, height: wide }).extractChannel(0).raw().toBuffer();
  for (let spot = 0; spot < soft.length; spot++) soft[spot] = Math.round(255 * Math.min(1, Math.max(0, (soft[spot] / 255 - 0.46) / 0.08)));
  return soft;
}

/** A logo in one colour on a ground of another: where the shape covers, the logo's colour. */
async function paint(shape: Buffer, width: number, ground: [number, number, number], logo: [number, number, number]): Promise<Buffer> {
  const out = Buffer.alloc(shape.length * 4);
  for (let spot = 0; spot < shape.length; spot++) { out[spot * 4] = logo[0]; out[spot * 4 + 1] = logo[1]; out[spot * 4 + 2] = logo[2]; out[spot * 4 + 3] = shape[spot]; }
  const mark = await sharp(out, { raw: { width, height: width, channels: 4 } }).resize(SIZE, SIZE, { kernel: "lanczos3" }).png().toBuffer();
  return sharp({ create: { width: SIZE, height: SIZE, channels: 4, background: { r: ground[0], g: ground[1], b: ground[2], alpha: 1 } } }).composite([{ input: mark }]).png().toBuffer();
}

/**
 * A small icon redrawn in its two colours: the ground, and the logo as a clean shape in the logo's own colour. Enlarged
 * as a picture it would be a blur; as a shape with a hard edge it is sharp at any size. `px` is given for a small source,
 * whose outline is smoothed first.
 */
async function redraw(flat: Buffer, ground: [number, number, number], px?: number): Promise<Buffer> {
  const far: [number, number, number][] = [];
  const gap = (i: number) => Math.hypot(flat[i] - ground[0], flat[i + 1] - ground[1], flat[i + 2] - ground[2]);
  for (let i = 0; i < flat.length; i += 4) if (gap(i) > 70) far.push([flat[i], flat[i + 1], flat[i + 2]]);
  const logo = dominant(far);
  if (!logo || far.length < SIZE * SIZE * 0.01) return sharp(flat, { raw: { width: SIZE, height: SIZE, channels: 4 } }).png().toBuffer();
  const reach = Math.max(1, Math.hypot(logo[0] - ground[0], logo[1] - ground[1], logo[2] - ground[2]));
  if (px) {
    const cover = new Float32Array(SIZE * SIZE);
    for (let spot = 0; spot < cover.length; spot++) cover[spot] = gap(spot * 4) / reach;
    return paint(await smooth(cover, px), SIZE * FINE, ground, logo);
  }
  const out = Buffer.alloc(flat.length);
  for (let i = 0; i < flat.length; i += 4) {
    const t = Math.min(1, Math.max(0, (gap(i) / reach - 0.32) / 0.36));
    const edge = t * t * (3 - 2 * t);
    for (let c = 0; c < 3; c++) out[i + c] = Math.round(ground[c] + (logo[c] - ground[c]) * edge);
    out[i + 3] = 255;
  }
  return sharp(out, { raw: { width: SIZE, height: SIZE, channels: 4 } }).png().toBuffer();
}

/** What cannot be reached from the border without crossing something solid is inside: marks the rest. */
function reach(solid: (spot: number) => boolean): Uint8Array {
  const outside = new Uint8Array(SIZE * SIZE);
  const stack: number[] = [];
  for (let step = 0; step < SIZE; step++) stack.push(step, (SIZE - 1) * SIZE + step, step * SIZE, step * SIZE + SIZE - 1);
  while (stack.length) {
    const spot = stack.pop() as number;
    if (outside[spot] || solid(spot)) continue;
    outside[spot] = 1;
    const x = spot % SIZE, y = (spot - x) / SIZE;
    if (x > 0) stack.push(spot - 1);
    if (x < SIZE - 1) stack.push(spot + 1);
    if (y > 0) stack.push(spot - SIZE);
    if (y < SIZE - 1) stack.push(spot + SIZE);
  }
  return outside;
}

/** How many pixels in from the outside each pixel is (0 for the outside itself), counted up to a limit; 255 beyond it. */
function depthOf(outside: Uint8Array, limit: number): Uint8Array {
  const depth = new Uint8Array(SIZE * SIZE).fill(255);
  let front: number[] = [];
  for (let spot = 0; spot < outside.length; spot++) if (outside[spot]) { depth[spot] = 0; front.push(spot); }
  for (let step = 1; step <= limit && front.length; step++) {
    const next: number[] = [];
    for (const spot of front) {
      const x = spot % SIZE, y = (spot - x) / SIZE;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= SIZE || ny >= SIZE) continue;
        const near = ny * SIZE + nx;
        if (depth[near] !== 255) continue;
        depth[near] = step;
        next.push(near);
      }
    }
    front = next;
  }
  return depth;
}

/**
 * An icon's plate carried over its own edge and on to the corners of the square. The edge of a disc or of a rounded
 * square is a pixel or two of its colour going see-through or going white; left in the tile it shows as a ring (Ramp's
 * yellow disc had a dark one, Robin, 2 Jan 2027). Every pixel outside the plate, or within `rim` pixels of its edge,
 * takes the colour of the nearest pixel further in, so a flat plate stays flat and a gradient runs on to the corner.
 */
function spread(data: Buffer, outside: Uint8Array, rim: number): Buffer {
  const depth = depthOf(outside, rim);
  const out = Buffer.from(data);
  const done = new Uint8Array(SIZE * SIZE);
  let front: number[] = [];
  for (let spot = 0; spot < done.length; spot++) if (depth[spot] === 255) { done[spot] = 1; front.push(spot); }
  if (!front.length || front.length === done.length) return out;
  // Straight neighbours before diagonal ones, so the colour travels the shorter way.
  const steps = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]];
  while (front.length) {
    const next: number[] = [];
    for (const [dx, dy] of steps) for (const spot of front) {
      const x = spot % SIZE + dx, y = (spot - (spot % SIZE)) / SIZE + dy;
      if (x < 0 || y < 0 || x >= SIZE || y >= SIZE) continue;
      const near = y * SIZE + x;
      if (done[near]) continue;
      done[near] = 1;
      out[near * 4] = out[spot * 4]; out[near * 4 + 1] = out[spot * 4 + 1]; out[near * 4 + 2] = out[spot * 4 + 2]; out[near * 4 + 3] = 255;
      next.push(near);
    }
    front = next;
  }
  return out;
}

/**
 * Whether what is drawn on a ground is one more colour and nothing else: every pixel away from the ground lies between
 * the ground and that colour (its soft edges do), not off to a third.
 */
function twoTone(flat: Buffer, ground: [number, number, number]): boolean {
  const far: [number, number, number][] = [];
  for (let i = 0; i < flat.length; i += 4) if (Math.hypot(flat[i] - ground[0], flat[i + 1] - ground[1], flat[i + 2] - ground[2]) > 70) far.push([flat[i], flat[i + 1], flat[i + 2]]);
  if (far.length < SIZE * SIZE * 0.01) return false;
  const logo = dominant(far);
  if (!logo) return false;
  const axis = [logo[0] - ground[0], logo[1] - ground[1], logo[2] - ground[2]];
  const length = axis[0] ** 2 + axis[1] ** 2 + axis[2] ** 2;
  if (length < 70 * 70) return false;
  let between = 0;
  for (const [r, g, b] of far) {
    const along = Math.min(1.25, Math.max(0, ((r - ground[0]) * axis[0] + (g - ground[1]) * axis[1] + (b - ground[2]) * axis[2]) / length));
    if (Math.hypot(r - ground[0] - along * axis[0], g - ground[1] - along * axis[1], b - ground[2] - along * axis[2]) < 42) between++;
  }
  return between / far.length > 0.93;
}

/**
 * A logo cut out of its icon as a see-through hole would vanish once the icon stands on its own colour. Every hole that
 * is closed in by the icon is filled with white, or near-black on a light icon.
 */
function fillHoles(data: Buffer, outside: Uint8Array, ground: [number, number, number]): Buffer {
  const fill = luma(...ground) > 0.62 ? 17 : 255;
  const out = Buffer.from(data);
  for (let spot = 0; spot < outside.length; spot++) {
    if (outside[spot]) continue;
    const i = spot * 4, alpha = out[i + 3] / 255;
    if (alpha >= 1) continue;
    for (let c = 0; c < 3; c++) out[i + c] = Math.round(out[i + c] * alpha + fill * (1 - alpha));
    out[i + 3] = 255;
  }
  return out;
}

async function compose({ data, px }: Pixels, tint?: string, art = false): Promise<{ png: Buffer; color: string; how: Entry["how"] } | null> {
  const small = px < 100;
  // How wide the soft edge of a plate is at this size: a small source is enlarged, and its edge with it.
  const soft = small ? 7 : 4;
  const at = (x: number, y: number) => { const i = (y * SIZE + x) * 4; return [data[i], data[i + 1], data[i + 2], data[i + 3]] as const; };
  const image = (buffer: Buffer) => sharp(buffer, { raw: { width: SIZE, height: SIZE, channels: 4 } });

  // 1. Already a coloured square. The middle of each side is looked at, two pixels in: rounded corners do not count.
  const ring: (readonly [number, number, number, number])[] = [];
  for (let step = Math.round(SIZE * 0.22); step < SIZE * 0.78; step += 2) ring.push(at(step, 2), at(step, SIZE - 3), at(2, step), at(SIZE - 3, step));
  const solid = ring.filter(([r, g, b, a]) => a > 200 && !isWhite(r, g, b));
  if (solid.length >= ring.length * 0.85) {
    const edge = dominant(solid.map(([r, g, b]) => [r, g, b])) ?? [0, 0, 0];
    const beyond = reach((spot) => data[spot * 4 + 3] > 127);
    const whole = spread(fillHoles(data, beyond, edge), beyond, soft);
    const flat = image(whole).flatten({ background: { r: edge[0], g: edge[1], b: edge[2] } });
    // A small icon in two colours is drawn again sharp. One in more colours stays a picture: drawn again it would lose
    // them (Wolters Kluwer's disc of blue, green and red squares came out as two greens).
    const pixels = await flat.ensureAlpha().raw().toBuffer();
    const png = small && twoTone(pixels, edge) ? await redraw(pixels, edge, px) : await flat.png().toBuffer();
    return { png, color: hex(...edge), how: "tile" };
  }

  // 2. Something on white or on nothing. How much of the logo a pixel is: its opacity, less its whiteness where white is blank.
  const measure = (whiteIsBlank: boolean) => {
    const ink = new Float32Array(SIZE * SIZE);
    const coloured: [number, number, number][] = [];
    let left = SIZE, top = SIZE, right = -1, bottom = -1, white = 0;
    for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
      const [r, g, b, a] = at(x, y);
      const whiteness = Math.min(1, Math.max(0, (Math.min(r, g, b) - 200) / 50));
      const value = (a / 255) * (whiteIsBlank ? 1 - whiteness : 1);
      ink[y * SIZE + x] = value;
      if (value <= 0.5) continue;
      if (x < left) left = x;
      if (x > right) right = x;
      if (y < top) top = y;
      if (y > bottom) bottom = y;
      if (isWhite(r, g, b)) white++;
      else coloured.push([r, g, b]);
    }
    return { ink, coloured, white, left, top, right, bottom };
  };
  let onWhite = ring.filter(([r, g, b, a]) => a > 200 && isWhite(r, g, b)).length > ring.length * 0.5;
  let seen = measure(onWhite);
  if (!onWhite && seen.white > seen.coloured.length * 1.2) {
    // A white plate with the logo on it: the plate is the blank, the logo is what is drawn on it.
    const again = measure(true);
    if (again.right >= 0) { seen = again; onWhite = true; }
  }
  const { ink, coloured, white, left, top, right, bottom } = seen;
  if (right < 0) return null;
  const width = right - left + 1, height = bottom - top + 1, area = width * height;
  const given = tint ? ([1, 3, 5].map((from) => parseInt(tint.slice(from, from + 2), 16)) as [number, number, number]) : null;
  const brand = (given && luma(...given) < 0.93 ? given : null) ?? dominant(coloured) ?? [17, 17, 17];
  const light = luma(...brand) > 0.62;
  const ground = { create: { width: SIZE, height: SIZE, channels: 4 as const, background: { r: brand[0], g: brand[1], b: brand[2], alpha: 1 } } };
  const outside = reach((spot) => ink[spot] > 0.5);

  // 3. A badge: a disc or a rounded square of the brand's colour with the logo drawn in it. Its own shape is the tile:
  // grown until it covers the square, and what is left at the corners is its colour.
  let inside = 0, holes = 0;
  const side = Math.max(width, height), cx = left + width / 2, cy = top + height / 2;
  // The plate of a badge bulges nowhere inward: a disc, a rounded square, a shield. It is measured against the tightest
  // outline that can be drawn round it with straight lines (its convex hull); a head with hair or a clover falls short.
  const rim: [number, number][] = [];
  for (let y = top; y <= bottom; y++) {
    let first = -1, last = -1;
    for (let x = left; x <= right; x++) {
      if (outside[y * SIZE + x]) continue;
      inside++;
      if (ink[y * SIZE + x] <= 0.5) holes++;
      if (first < 0) first = x;
      last = x;
    }
    if (first >= 0) rim.push([first, y], [last + 1, y], [first, y + 1], [last + 1, y + 1]);
  }
  const cross = (o: [number, number], a: [number, number], b: [number, number]) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const sortedRim = rim.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const half = (points: [number, number][]) => {
    const chain: [number, number][] = [];
    for (const point of points) {
      while (chain.length >= 2 && cross(chain[chain.length - 2], chain[chain.length - 1], point) <= 0) chain.pop();
      chain.push(point);
    }
    return chain.slice(0, -1);
  };
  const hull = [...half(sortedRim), ...half([...sortedRim].reverse())];
  let hullArea = 0;
  for (let index = 0; index < hull.length; index++) { const a = hull[index], b = hull[(index + 1) % hull.length]; hullArea += a[0] * b[1] - b[0] * a[1]; }
  const plate = inside / Math.max(1, Math.abs(hullArea) / 2) > 0.965 && inside / area > 0.7;
  // Something drawn in it: holes, white, or a much lighter or darker colour. A plain filled shape is itself the logo.
  const other = coloured.filter(([r, g, b]) => Math.abs(luma(r, g, b) - luma(...brand)) > 0.45).length;
  const drawn = (holes + white + other) / area;
  // A ring is a logo, not a plate with something on it: what is drawn in a badge takes the smaller part of it.
  if (!given && !art && plate && holes / Math.max(1, inside) < 0.4 && coloured.length / area > 0.45 && drawn > 0.02 && Math.min(width, height) / Math.max(width, height) > 0.85) {
    // Holes in the plate are filled, then the plate is carried over its soft edge and out to the corners: no ring is left.
    const filled = spread(fillHoles(data, outside, brand), outside, soft);
    const crop = Math.max(8, Math.round(side * 0.95));
    const x0 = Math.max(0, Math.min(SIZE - crop, Math.round(cx - crop / 2))), y0 = Math.max(0, Math.min(SIZE - crop, Math.round(cy - crop / 2)));
    const grown = await image(filled).extract({ left: x0, top: y0, width: Math.min(crop, SIZE - x0), height: Math.min(crop, SIZE - y0) }).resize(SIZE, SIZE, { fit: "fill" }).png().toBuffer();
    const whole = await sharp(ground).composite([{ input: grown }]).raw().toBuffer();
    // A badge in two colours (its ground and one more) is drawn again as a clean shape, so a soft logo gets a hard edge.
    // One in more colours stays a picture, however small its source.
    const png = twoTone(whole, brand) ? await redraw(whole, brand, small ? px : undefined) : await image(whole).png().toBuffer();
    return { png, color: hex(...brand), how: "badge" };
  }

  // 4. A logo that is a picture in several colours keeps them, on near-black.
  if (art) {
    const room = Math.round(SIZE * 0.62);
    const cut = await image(data).extract({ left, top, width, height }).resize(room, room, { fit: "inside" }).png().toBuffer();
    const dark = { create: { width: SIZE, height: SIZE, channels: 4 as const, background: { r: 17, g: 17, b: 17, alpha: 1 } } };
    return { png: await sharp(dark).composite([{ input: cut, gravity: "centre" }]).png().toBuffer(), color: "#111111", how: "mark" };
  }

  // 5. A bare logo: its shape in white (near-black on a light colour), 56 % of the tile at most, in the middle.
  const shade = light ? 17 : 255;
  const room = Math.round(SIZE * 0.56);
  const scale = Math.min(room / width, room / height);
  const fit = [Math.max(1, Math.round(width * scale)), Math.max(1, Math.round(height * scale))] as const;
  if (small) {
    const fine = await smooth(ink, px);
    const wide = SIZE * FINE, tinted = Buffer.alloc(wide * wide * 4, shade);
    for (let spot = 0; spot < fine.length; spot++) tinted[spot * 4 + 3] = fine[spot];
    const mark = await sharp(tinted, { raw: { width: wide, height: wide, channels: 4 } })
      .extract({ left: left * FINE, top: top * FINE, width: width * FINE, height: height * FINE }).resize(fit[0], fit[1], { kernel: "lanczos3" }).png().toBuffer();
    return { png: await sharp(ground).composite([{ input: mark, gravity: "centre" }]).png().toBuffer(), color: hex(...brand), how: "mark" };
  }
  // The edge as measured is almost a yes or no for each pixel, which leaves steps on it. It is softened by less than a
  // pixel, with room around the logo for it, and nothing is cut: a part drawn half see-through (Legora, Qwilr) stays so.
  const margin = 3, all = SIZE + 2 * margin;
  const grey = Buffer.alloc(all * all);
  for (let y = top; y <= bottom; y++) for (let x = left; x <= right; x++) grey[(y + margin) * all + x + margin] = Math.round(255 * Math.min(1, Math.max(0, (ink[y * SIZE + x] - 0.12) / 0.76)));
  const eased = await sharp(grey, { raw: { width: all, height: all, channels: 1 } }).blur(0.75).extractChannel(0).raw().toBuffer();
  const shape = Buffer.alloc(all * all * 4, shade);
  for (let spot = 0; spot < eased.length; spot++) shape[spot * 4 + 3] = eased[spot];
  const mark = await sharp(shape, { raw: { width: all, height: all, channels: 4 } })
    .extract({ left, top, width: width + 2 * margin, height: height + 2 * margin })
    .resize(Math.round((width + 2 * margin) * scale), Math.round((height + 2 * margin) * scale), { fit: "fill", kernel: "lanczos3" }).png().toBuffer();
  const png = await sharp(ground).composite([{ input: mark, gravity: "centre" }]).png().toBuffer();
  return { png, color: hex(...brand), how: "mark" };
}

/**
 * Companies whose site is not known. Their name with ".com" is somebody else's page (a domain for sale, a person's own
 * site), and a stranger's picture must not stand for them: they keep their initial.
 */
const NO_SITE = new Set(["birdie", "blockmann", "juno ai", "pancake ai", "zimmer consulting"]);

/** Brands whose logo is a small picture in several colours; as one flat shape it would be a blot. */
const ART = new Set(["clay"]);

type Mark = {
  ground: string;
  /** The logo's colour; without it the file's own colours stay. */
  ink?: string;
  /** How much of the tile the logo's longer side takes; 1 fills the tile. */
  room: number;
  /** The file draws the logo as a hole in a plate: the hole is the logo. */
  cut?: boolean;
};

/**
 * Brands whose site gives an app only a small icon, drawn from a vector of their logo instead (data/brand-marks, where
 * README.md says what each was taken from). Ground, colour and size are those of the small icon.
 */
const MARKS: Record<string, Mark> = {
  "360learning": { ground: "#4ac994", ink: "#202024", room: 0.7 },
  airtable: { ground: "#fcb500", ink: "#111111", room: 0.56 },
  airwallex: { ground: "#f15747", ink: "#ffffff", room: 0.56 },
  asana: { ground: "#fa6678", ink: "#ffffff", room: 0.56 },
  attio: { ground: "#191919", ink: "#ffffff", room: 0.56 },
  broadridge: { ground: "#001f5a", ink: "#ffffff", room: 0.72 },
  buena: { ground: "#0c0a09", ink: "#ffffff", room: 0.74 },
  "claude-for-business": { ground: "#1f1f1f", ink: "#ffffff", room: 0.56 },
  "culture-amp": { ground: "#000000", ink: "#ffffff", room: 0.56 },
  dataiku: { ground: "#191919", ink: "#ffffff", room: 0.56, cut: true },
  docker: { ground: "#101010", ink: "#ffffff", room: 0.56 },
  fastly: { ground: "#ff282d", ink: "#ffffff", room: 0.56 },
  "fin-ai": { ground: "#111111", ink: "#ffffff", room: 0.56 },
  grammarly: { ground: "#027e6f", ink: "#ffffff", room: 0.72, cut: true },
  infisical: { ground: "#f7fe62", ink: "#000000", room: 0.66 },
  intercom: { ground: "#020202", ink: "#ffffff", room: 0.72, cut: true },
  "libra-by-wolters-kluwer": { ground: "#cae3b2", room: 1 },
  lokalise: { ground: "#fcb9b0", ink: "#131e29", room: 0.65 },
  nasdaq: { ground: "#0090ba", ink: "#ffffff", room: 0.56 },
  // Not small, but its one solid shape was taken for a plate and only a corner of it showed.
  personio: { ground: "#000000", ink: "#ffffff", room: 0.56 },
  recurly: { ground: "#ffd706", ink: "#0a0a0a", room: 0.72 },
  slack: { ground: "#521753", room: 0.66 },
  tinybird: { ground: "#27f795", ink: "#25283d", room: 0.59 },
  toptal: { ground: "#204ecf", ink: "#ffffff", room: 0.59 },
  veed: { ground: "#121212", ink: "#99ff1a", room: 0.7 },
  zendesk: { ground: "#12130e", ink: "#ffffff", room: 0.59 },
};

/** A tile drawn from a vector: rendered large, cut to what is drawn, and set in the middle of its ground. */
async function fromMark(slug: string, mark: Mark): Promise<Buffer> {
  const svg = await fs.readFile(path.join(MARK_FILES, `${slug}.svg`), "utf8");
  const [, , boxWidth, boxHeight] = (svg.match(/viewBox="([^"]+)"/)?.[1] ?? "0 0 24 24").split(/\s+/).map(Number);
  const large = 1536 / Math.max(boxWidth, boxHeight);
  const width = Math.round(boxWidth * large), height = Math.round(boxHeight * large);
  const data = await sharp(Buffer.from(svg.replace("<svg", `<svg width="${width}" height="${height}"`))).ensureAlpha().raw().toBuffer();
  if (mark.cut) {
    // What cannot be reached from the edge without crossing the plate is the hole.
    const out = new Uint8Array(width * height);
    const stack: number[] = [];
    for (let x = 0; x < width; x++) stack.push(x, (height - 1) * width + x);
    for (let y = 0; y < height; y++) stack.push(y * width, y * width + width - 1);
    while (stack.length) {
      const spot = stack.pop() as number;
      if (out[spot] || data[spot * 4 + 3] > 127) continue;
      out[spot] = 1;
      const x = spot % width;
      if (x > 0) stack.push(spot - 1);
      if (x < width - 1) stack.push(spot + 1);
      if (spot >= width) stack.push(spot - width);
      if (spot < width * (height - 1)) stack.push(spot + width);
    }
    for (let spot = 0; spot < out.length; spot++) data[spot * 4 + 3] = !out[spot] && data[spot * 4 + 3] <= 127 ? 255 : 0;
  }
  if (mark.ink) {
    const [r, g, b] = [1, 3, 5].map((from) => parseInt((mark.ink as string).slice(from, from + 2), 16));
    for (let i = 0; i < data.length; i += 4) { data[i] = r; data[i + 1] = g; data[i + 2] = b; }
  }
  let left = width, top = height, right = -1, bottom = -1;
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    if (data[(y * width + x) * 4 + 3] < 64) continue;
    if (x < left) left = x;
    if (x > right) right = x;
    if (y < top) top = y;
    if (y > bottom) bottom = y;
  }
  const room = Math.round(SIZE * mark.room);
  const logo = await sharp(data, { raw: { width, height, channels: 4 } }).extract({ left, top, width: right - left + 1, height: bottom - top + 1 })
    .resize(room, room, { fit: "inside", kernel: "lanczos3" }).png().toBuffer();
  return sharp({ create: { width: SIZE, height: SIZE, channels: 4, background: mark.ground } }).composite([{ input: logo, gravity: "centre" }]).png().toBuffer();
}

async function make(name: string): Promise<Entry | null> {
  const slug = brandSlug(name);
  if (MARKS[slug]) {
    await fs.writeFile(path.join(OUT, `${slug}.webp`), await sharp(await fromMark(slug, MARKS[slug])).webp({ quality: 92 }).toBuffer());
    return { color: MARKS[slug].ground, from: "vector", how: "mark", px: 512 };
  }
  const domain = NO_SITE.has(name.toLowerCase()) ? null : companyDomain(name);
  if (!domain) return null;
  const icons = await iconsOf(domain);
  if (process.env.SHOW) console.log(name, domain, icons.map((icon) => `${icon.kind}:${icon.size}${icon.tint ? `:${icon.tint}` : ""} ${icon.url}`).join("\n   "));
  for (const icon of icons) {
    const file = await get(icon.url, 10000);
    if (!file.ok || /html/i.test(file.type) || file.body.length < 200) continue;
    const pixels = await read(file.body);
    if (!pixels || pixels.px < 40) continue;
    const made = await compose(pixels, icon.tint, ART.has(name.toLowerCase()));
    if (!made) continue;
    if (process.env.SHOW) await fs.writeFile(path.join(process.env.SHOW, `${brandSlug(name)}-source.png`), await sharp(pixels.data, { raw: { width: SIZE, height: SIZE, channels: 4 } }).png().toBuffer());
    await fs.writeFile(path.join(OUT, `${brandSlug(name)}.webp`), await sharp(made.png).webp({ quality: 92 }).toBuffer());
    return { color: made.color, from: icon.kind, how: made.how, px: pixels.px };
  }
  return null;
}

async function main() {
  await fs.mkdir(OUT, { recursive: true });
  const asked = process.argv.slice(2);
  const names = asked.length ? asked : (JSON.parse(await fs.readFile(NAMES, "utf8")) as string[]);
  const brands = [...new Map(names.map((name) => [brandName(name).toLowerCase(), brandName(name)])).values()];
  let list: Record<string, string> = {};
  try { list = JSON.parse(await fs.readFile(LIST, "utf8")) as Record<string, string>; } catch { /* the first run starts the list */ }
  const queue = [...brands];
  const missing: string[] = [];
  await Promise.all(Array.from({ length: 24 }, async () => {
    for (let name = queue.shift(); name; name = queue.shift()) {
      const entry = await make(name).catch(() => null);
      if (entry) list[name.toLowerCase()] = entry.color;
      else { missing.push(name); delete list[name.toLowerCase()]; }
      console.log(`${entry ? "ok  " : "none"} ${name}${entry ? `  ${entry.how} from ${entry.from} ${entry.px}px ${entry.color}` : ""}`);
    }
  }));
  const sorted = Object.fromEntries(Object.entries(list).sort(([a], [b]) => a.localeCompare(b)));
  await fs.writeFile(LIST, `${JSON.stringify(sorted, null, 1)}\n`);
  console.log(`${Object.keys(sorted).length} brands have a tile; nothing usable for: ${missing.join(", ") || "none"}`);
}

main();
