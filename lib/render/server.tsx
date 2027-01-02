import React from "react";
import sharp from "sharp";
import type { Page } from "playwright-core";
import { fontCss, withPictures } from "@/lib/render/assets";
import { Ad } from "@/lib/render/ad";
import { inTurn, sharedBrowser } from "@/lib/render/browser";
import { checkAd, type Issue } from "@/lib/render/check";
import type { AdSpec } from "@/lib/render/design";
import { fitAd, seeAd, type SeenAd } from "@/lib/render/fit";
import { drawing, plainDrawing, type Shots } from "@/lib/render/svg";
import { traceAd, type Piece } from "@/lib/render/trace";

export type Size = { width: number; height: number };

/** The page an ad is drawn in. The same markup the preview shows, with its fonts and pictures inside. */
export async function adDocument(spec: AdSpec, size: Size, css: string, title = "Ad"): Promise<string> {
  // Next does not let a route import this at the top.
  const { renderToStaticMarkup } = await import("react-dom/server");
  const markup = renderToStaticMarkup(<Ad spec={spec} width={size.width} height={size.height} />);
  const name = title.replace(/[&<>"]/g, " ").trim() || "Ad";
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${name}</title><style>${css}\n*{box-sizing:border-box}html,body{margin:0;padding:0;background:#fff}body{font-family:"Inter",sans-serif}[data-ad]{-webkit-text-size-adjust:none}</style></head><body>${markup}</body></html>`;
}

export function adText(spec: AdSpec): string {
  return [spec.headline, spec.body, spec.cta, spec.brand.name, spec.brand.site, JSON.stringify(spec.extras), "Source: Before With → 0123456789"].join(" ");
}

export type DrawnAd = {
  png: Buffer;
  /** The finished page as one file, texts already fitted. */
  html: string;
  seen: SeenAd;
  issues: Issue[];
  /** Brand fonts nobody has a file of: the ad is set in a stand-in. */
  missingFonts: string[];
};

async function open(html: string, size: Size, scale = 1): Promise<{ page: Page; close: () => Promise<void> }> {
  const browser = await sharedBrowser();
  const context = await browser.newContext({ viewport: size, deviceScaleFactor: scale, javaScriptEnabled: true });
  const page = await context.newPage();
  page.setDefaultTimeout(15_000);
  // Everything the ad needs is in it. Nothing in it may reach out.
  await page.route("**/*", (route) => route.abort());
  await page.setContent(html, { waitUntil: "load" });
  // Some compilers wrap named functions in this helper; the functions below are sent to the page as text.
  await page.evaluate("globalThis.__name = (value) => value");
  return { page, close: () => context.close().catch(() => undefined) };
}

/** The ad's picture or screen is not there any more. */
export class LostPicture extends Error {}

/** Draws an ad in one size: its picture, its page as a file, and what the checks say about it. */
export function drawAd(input: { spec: AdSpec; size: Size; userId: string; check?: boolean; title?: string }): Promise<DrawnAd> {
  return inTurn(() => draw(input));
}

/** The ad in a page of its own, with its pictures and fonts in and every text fitted. */
async function setUp(input: { spec: AdSpec; size: Size; userId: string; title?: string }, scale = 1) {
  const { size } = input;
  const [{ spec, lost }, fonts] = await Promise.all([withPictures(input.spec, input.userId), fontCss(input.spec, adText(input.spec), input.userId)]);
  // The ad's own picture or screen missing would leave a hole: better no file than a wrong one.
  if (lost.some((what) => what === "picture" || what === "screenshot")) throw new LostPicture(`The ad's ${lost[0]} could not be read.`);
  const { page, close } = await open(await adDocument(spec, size, fonts.css, input.title), size, scale);
  try {
    const unloaded = await page.evaluate(async () => {
      await Promise.all([...document.fonts].map((face) => face.load().catch(() => undefined)));
      await document.fonts.ready;
      await Promise.all([...document.images].map((image) => image.decode().catch(() => undefined)));
      return [...document.fonts].filter((face) => face.status !== "loaded").map((face) => face.family);
    });
    if (unloaded.length) throw new Error(`The font ${unloaded[0]} did not load.`);
    const root = page.locator("[data-ad]");
    await root.evaluate(fitAd as (element: Element) => number);
    return { page, close, root, spec, lost, fonts };
  } catch (error) {
    await close();
    throw error;
  }
}

/** The ad as layers a design tool opens: live texts, shapes and pictures. */
export function layerAd(input: { spec: AdSpec; size: Size; userId: string; title?: string }): Promise<{ svg: string; missingFonts: string[] }> {
  return inTurn(async () => {
    // Twice the pixels, for the few parts that can only be photographed.
    const { page, close, root, fonts } = await setUp(input, 2);
    try {
      const pieces = await Promise.all((await root.evaluate(traceAd as (element: Element) => Piece[])).map(plainPicture));
      const shots: Shots = {};
      await page.addStyleTag({ content: "html,body{background:transparent!important}[data-ad],[data-ad] *{visibility:hidden!important}[data-ad] [data-now],[data-ad] [data-now=whole] *{visibility:visible!important}" });
      for (const piece of pieces) {
        if (piece.kind !== "shot") continue;
        await page.evaluate(({ id, whole }) => {
          for (const element of document.querySelectorAll<HTMLElement>("[data-now]")) delete element.dataset.now;
          document.querySelector<HTMLElement>(`[data-cut="${id}"]`)!.dataset.now = whole ? "whole" : "own";
        }, piece);
        const shot = await page.screenshot({ type: "png", omitBackground: true, clip: { x: piece.x, y: piece.y, width: piece.w, height: piece.h } });
        shots[piece.id] = `data:image/png;base64,${shot.toString("base64")}`;
      }
      return { svg: drawing(pieces, input.size, shots, input.title ?? "Ad"), missingFonts: fonts.missing };
    } finally {
      await close();
    }
  });
}

/** Design tools read PNG and JPEG for certain. A simple drawn logo goes in as shapes, another large enough to stay sharp. */
async function plainPicture(piece: Piece): Promise<Piece> {
  if (piece.kind !== "image" || /^data:image\/(png|jpeg)/.test(piece.src)) return piece;
  const [head, data = ""] = piece.src.split(/,(.*)/s);
  const bytes = head.includes(";base64") ? Buffer.from(data, "base64") : Buffer.from(decodeURIComponent(data));
  const logo = head.includes("svg") && !piece.clips.length ? plainDrawing(bytes.toString("utf8")) : null;
  if (logo) return { kind: "drawing", name: piece.name, ...logo, x: piece.x, y: piece.y, w: piece.w, h: piece.h };
  const png = await sharp(bytes, { density: head.includes("svg") ? 300 : 72 }).resize({ width: Math.min(3000, Math.max(1, Math.round(piece.w * 3))), withoutEnlargement: !head.includes("svg") }).png().toBuffer().catch(() => null);
  return png ? { ...piece, src: `data:image/png;base64,${png.toString("base64")}` } : piece;
}

async function draw(input: { spec: AdSpec; size: Size; userId: string; check?: boolean; title?: string }): Promise<DrawnAd> {
  const { size } = input;
  const { page, close, root, spec, lost, fonts } = await setUp(input);
  try {
    const seen = await root.evaluate(seeAd as (element: Element) => SeenAd);
    const png = await page.screenshot({ type: "png" });
    const html = await page.content();
    let issues: Issue[] = [];
    if (input.check) {
      await page.addStyleTag({ content: "[data-role],[data-role] *{color:transparent!important}" });
      const bare = await page.screenshot({ type: "png" });
      issues = await checkAd({ seen, bare, spec, size, lost, missingFonts: fonts.missing });
    }
    return { png, html, seen, issues, missingFonts: fonts.missing };
  } finally {
    await close();
  }
}
