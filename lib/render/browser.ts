import type { Browser } from "playwright-core";

const CHROMIUM = Symbol.for("adkin.chromium");
type Kept = { [CHROMIUM]?: Promise<Browser> };

/** Playwright's own browser on a computer; on Vercel, where that binary is not, the packed one. */
export async function launchBrowser(): Promise<Browser> {
  try {
    const { chromium } = await import("playwright");
    return await chromium.launch({ headless: true });
  } catch {
    // Not installed here.
  }
  const pack = await import("@sparticuz/chromium");
  const { chromium: core } = await import("playwright-core");
  const chromium = pack.default;
  return core.launch({ args: chromium.args, executablePath: await chromium.executablePath(), headless: true });
}

/** One browser per server, kept open between ads: starting it takes longer than drawing one. */
export async function sharedBrowser(): Promise<Browser> {
  const kept = globalThis as Kept;
  // Asked for by several ads at once, it is still started once: the promise is kept before anything is awaited.
  const opening = (kept[CHROMIUM] ??= launchBrowser());
  const ready = await opening.catch(() => null);
  if (ready?.isConnected()) return ready;
  if (kept[CHROMIUM] === opening) delete kept[CHROMIUM];
  return (kept[CHROMIUM] ??= launchBrowser());
}

/** Pages open at once. Several ads are drawn on one server, and each page holds a full-size picture in memory. */
const MOST = 3;
let open = 0;
const waiting: (() => void)[] = [];

export async function inTurn<T>(work: () => Promise<T>): Promise<T> {
  if (open >= MOST) await new Promise<void>((resolve) => waiting.push(resolve));
  else open += 1;
  try {
    return await work();
  } finally {
    // The place goes straight to the next one in line.
    const next = waiting.shift();
    if (next) next();
    else open -= 1;
  }
}
