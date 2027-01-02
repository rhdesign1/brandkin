/*
 * Which grounds a logo works on, read from its pixels. Works on plain RGBA so the server (sharp) and the browser (canvas)
 * share it.
 */

export type LogoRead = {
  /** light: a white logo made for dark grounds. dark: one dark or colored mark. plate: a filled shape with white cut into it. */
  tone: "light" | "dark" | "plate";
  /** The logo in white, for dark and colored grounds. */
  light: Uint8ClampedArray;
  /** The logo with its white turned near-black, for light grounds. Only when the logo is white. */
  dark: Uint8ClampedArray | null;
};

const INK = 17;

export function readLogo(pixels: Uint8Array | Uint8ClampedArray, width: number, height: number): LogoRead | null {
  const count = width * height;
  if (!count || pixels.length < count * 4) return null;
  const alpha = new Float32Array(count);
  for (let index = 0; index < count; index += 1) alpha[index] = pixels[index * 4 + 3] / 255;
  const channel = (index: number, at: number) => pixels[index * 4 + at];

  // A picture saved on a flat ground (a JPG, an icon tile): a white ground is not part of the logo, a colored one is its plate.
  const corners = [0, width - 1, count - width, count - 1];
  const flat = corners.every((index) => alpha[index] > 0.95 && [0, 1, 2].every((at) => Math.abs(channel(index, at) - channel(corners[0], at)) < 12));
  const whiteness = (index: number) => Math.min(channel(index, 0), channel(index, 1), channel(index, 2)) / 255;
  if (flat && whiteness(corners[0]) > 0.92) for (let index = 0; index < count; index += 1) alpha[index] *= 1 - Math.max(0, Math.min(1, (whiteness(index) - 0.6) / 0.35));

  let solid = 0;
  let white = 0;
  // White that touches the outside belongs to a white logo; white closed in by color is cut into a plate.
  let outside = 0;
  let inside = 0;
  const near = (x: number, y: number) => {
    for (const [dx, dy] of [[2, 0], [-2, 0], [0, 2], [0, -2]]) {
      const nx = x + dx;
      const ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= width || ny >= height) outside += 1;
      else if (alpha[ny * width + nx] < 0.4) outside += 1;
      else if (whiteness(ny * width + nx) < 0.8) inside += 1;
    }
  };
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const index = y * width + x;
      if (alpha[index] < 0.5) continue;
      solid += 1;
      if (whiteness(index) < 0.86) continue;
      white += 1;
      near(x, y);
    }
  }
  if (solid < count * 0.004) return null;
  const share = white / solid;
  const isWhite = share > 0.92 || (share > 0.35 && outside > inside);
  const plate = !isWhite && share > 0.04 && inside >= outside;

  const light = new Uint8ClampedArray(count * 4);
  const dark = isWhite ? new Uint8ClampedArray(count * 4) : null;
  for (let index = 0; index < count; index += 1) {
    const at = index * 4;
    // On a plate the white letters become holes, so the ground shows through them.
    const cut = plate ? Math.max(0, Math.min(1, (1 - whiteness(index)) / 0.45)) : 1;
    light[at] = light[at + 1] = light[at + 2] = 255;
    if (isWhite) for (let c = 0; c < 3; c += 1) light[at + c] = channel(index, c);
    light[at + 3] = Math.round(alpha[index] * cut * 255);
    if (!dark) continue;
    const turned = whiteness(index) > 0.7;
    for (let c = 0; c < 3; c += 1) dark[at + c] = turned ? INK : channel(index, c);
    dark[at + 3] = Math.round(alpha[index] * 255);
  }
  return { tone: isWhite ? "light" : plate ? "plate" : "dark", light, dark };
}
