import sharp from "sharp";
import { assignButtons, assignColors, assignFonts, guessVisual } from "@/lib/generate/kit-shape";
import { classifyPalette } from "@/lib/generate/intent";
import { composeText } from "@/lib/generate/providers";
import { mockKit, publicSiteUrl } from "@/lib/generate/scrape";
import { blankKitFields, coerceBusiness, type BrandKit, type KitButton, type KitColor, type KitFont, type KitLogo, type VisualStyle } from "@/lib/generate/types";

export type KitFound = {
  name?: string;
  logo?: KitLogo;
  colors?: KitColor[];
  fonts?: KitFont[];
  buttons?: KitButton[];
  visual?: VisualStyle;
};

export type ExtractEvent = { stage: string } | { kit: BrandKit } | { error: string } | { found: KitFound };

type PageFacts = {
  title: string;
  description: string;
  headings: string[];
  paragraphs: string[];
  ctas: string[];
  fonts: string[];
  fontLinks: string[];
  colors: { hex: string; count: number }[];
  design: {
    surfaces: { bg: string; text: string | null; where: string }[];
    fills: { fill: string | null; text: string | null; border: string | null; radius: number; padding: string; label: string; treatment: "fill" | "outline" | "ghost"; hasIcon: boolean; casing: "upper" | "lower" | "title" | "as-typed" }[];
    buttonFills: { fill: string | null; text: string | null; border: string | null; radius: number; padding: string; label: string; treatment: "fill" | "outline" | "ghost"; hasIcon: boolean; casing: "upper" | "lower" | "title" | "as-typed" }[];
    display: { family: string; weight: number; sizePx: number | null; letterSpacing: string | null } | null;
    text: { family: string; weight: number; sizePx: number | null; letterSpacing: string | null } | null;
    link: string | null;
    logoLight: string | null;
    logoDark: string | null;
  };
  logoUrl: string | null;
  logoSvg: string | null;
  icons: string[];
  ogImage: string | null;
  links: string[];
  /** Alt text of logo images outside the header and footer: usually the "trusted by" strip. */
  customerLogos: string[];
};

const CHROME = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

async function launchBrowser() {
  try {
    const { chromium } = await import("playwright");
    return await chromium.launch({ headless: true });
  } catch {
    // Playwright's browser binary is not on Vercel. The Sparticuz build is.
  }
  const pack = await import("@sparticuz/chromium");
  const { chromium: core } = await import("playwright-core");
  const chromium = pack.default;
  return core.launch({
    args: chromium.args,
    executablePath: await chromium.executablePath(),
    headless: true,
  });
}

async function jpegData(buffer: Buffer, height?: number): Promise<string> {
  try {
    const meta = await sharp(buffer).rotate().metadata();
    let image = sharp(buffer).rotate();
    if (height && meta.height && meta.width) {
      image = sharp(buffer).rotate().extract({ left: 0, top: 0, width: meta.width, height: Math.min(height, meta.height) });
    }
    const out = await image.resize({ width: 960, withoutEnlargement: true }).jpeg({ quality: 58 }).toBuffer();
    return `data:image/jpeg;base64,${out.toString("base64")}`;
  } catch {
    return `data:image/jpeg;base64,${buffer.toString("base64")}`;
  }
}

function uniqueTexts(values: string[]): string[] {
  const out: string[] = [];
  for (const value of values) {
    const text = value.replace(/\s+/g, " ").trim();
    if (text.length < 2) continue;
    const half = Math.floor(text.length / 2);
    const left = text.slice(0, half).trim();
    const cleaned = left.length > 18 && text.slice(half).includes(left.slice(0, 18)) ? left : text;
    if (out.some((item) => item === cleaned || (cleaned.length > 24 && item.startsWith(cleaned.slice(0, 24))))) continue;
    out.push(cleaned);
  }
  return out;
}

function sameSite(from: string, to: string): boolean {
  try {
    const a = new URL(from);
    const b = new URL(to);
    return a.hostname.replace(/^www\./, "") === b.hostname.replace(/^www\./, "");
  } catch {
    return false;
  }
}

async function dismissCookies(page: import("playwright").Page) {
  const selectors = ["#onetrust-accept-btn-handler", "button[id*='accept' i]", "button[data-testid*='accept' i]"];
  for (const selector of selectors) {
    const node = page.locator(selector).first();
    if (await node.isVisible().catch(() => false)) {
      await node.click({ timeout: 1000 }).catch(() => undefined);
      await page.waitForTimeout(400);
      return;
    }
  }
}

async function readPage(page: import("playwright").Page): Promise<PageFacts> {
  return page.evaluate(new Function(`
    function hexOf(input) {
      const match = String(input).match(/rgba?\\(([^)]+)\\)/);
      if (!match) return null;
      const parts = match[1].split(",").map((item) => Number.parseFloat(item.trim()));
      if (parts.length < 3 || parts.some((item) => Number.isNaN(item))) return null;
      const alpha = parts[3] ?? 1;
      if (alpha < 0.45) return null;
      const hex = parts.slice(0, 3).map((item) => Math.max(0, Math.min(255, Math.round(item))).toString(16).padStart(2, "0")).join("");
      return "#" + hex;
    }
    function abs(value) {
      if (!value) return null;
      try { return new URL(value, location.href).href; } catch (error) { return null; }
    }
    const colors = new Map();
    const nodes = document.querySelectorAll("body, header, nav, main, section, a, button, h1, h2, h3, p");
    const sample = nodes.length > 500 ? Array.from(nodes).slice(0, 500) : Array.from(nodes);
    for (const node of sample) {
      const style = getComputedStyle(node);
      for (const prop of [style.backgroundColor, style.color, style.borderTopColor]) {
        const hex = hexOf(prop);
        if (!hex) continue;
        colors.set(hex, (colors.get(hex) || 0) + 1);
      }
    }
    function family(node) {
      if (!node) return "";
      return (getComputedStyle(node).fontFamily.split(",")[0] || "").replace(/["']/g, "").trim();
    }
    const fonts = [family(document.body), family(document.querySelector("h1")), family(document.querySelector("p")), family(document.querySelector("button"))].filter((item) => item && !/inherit|initial/i.test(item));
    const fontLinks = Array.from(document.querySelectorAll("link[href]")).map((node) => node.href).filter((href) => /fonts\\.google|use\\.typekit|fonts\\.adobe|fontshare/i.test(href));
    for (const sheet of Array.from(document.styleSheets)) {
      let rules;
      try { rules = sheet.cssRules; } catch (error) { continue; }
      for (const rule of Array.from(rules)) {
        const face = rule.cssText.match(/font-family:\\s*["']?([^;"']+)/i);
        if (rule.cssText.includes("@font-face") && face) fonts.push(face[1].trim());
      }
    }
    function textOf(node) { return (node.textContent || "").replace(/\\s+/g, " ").trim(); }
    const headings = Array.from(document.querySelectorAll("h1, h2, p, div")).map((node) => ({ text: textOf(node), size: Number.parseFloat(getComputedStyle(node).fontSize) || 0, kids: node.querySelectorAll("h1, h2, p").length })).filter((item) => item.kids === 0 && item.size >= 32 && item.text.length > 12 && item.text.length < 140).sort((a, b) => b.size - a.size).slice(0, 4).map((item) => item.text).concat(Array.from(document.querySelectorAll("h1, h2")).map(textOf).filter((item) => item.length > 8 && item.length < 160)).slice(0, 8);
    const paragraphs = Array.from(document.querySelectorAll("main p, header p, section p, p")).map(textOf).filter((item) => item.length > 40 && item.length < 280).slice(0, 6);
    const ctas = Array.from(new Set(Array.from(document.querySelectorAll("button, a")).filter((node) => { const text = textOf(node); const weight = Number.parseFloat(getComputedStyle(node).fontWeight) || 400; return text.length > 2 && text.length < 36 && (node.tagName === "BUTTON" || weight >= 600 || /button|btn|cta/i.test(String(node.className))); }).map(textOf))).slice(0, 8);
    const logoImg = document.querySelector("header img, nav img, a[href='/'] img, [class*='logo' i] img");
    const logoSvg = document.querySelector("header svg, nav svg, a[href='/'] svg, [class*='logo' i] svg");
    const icons = Array.from(document.querySelectorAll("link[rel]")).flatMap((node) => {
      const href = abs(node.getAttribute("href"));
      if (!href) return [];
      if (/apple-touch-icon|icon|mask-icon/i.test(node.rel)) return [href];
      return [];
    });
    const description = (document.querySelector("meta[name='description']") || {}).content
      || (document.querySelector("meta[property='og:description']") || {}).content
      || "";
    const og = document.querySelector("meta[property='og:image']");
    function surface(node, where) {
      if (!node) return null;
      const style = getComputedStyle(node);
      const bg = hexOf(style.backgroundColor);
      if (!bg) return null;
      const inner = node.querySelector("h1, h2, p, span") || node;
      return { bg, text: hexOf(getComputedStyle(inner).color), where };
    }
    function fontOf(node) {
      if (!node) return null;
      const style = getComputedStyle(node);
      const family = (style.fontFamily.split(",")[0] || "").replace(/["']/g, "").trim();
      if (!family) return null;
      return { family, weight: Number.parseFloat(style.fontWeight) || 400, sizePx: Number.parseFloat(style.fontSize) || null, letterSpacing: style.letterSpacing && style.letterSpacing !== "normal" ? style.letterSpacing : null };
    }
    const controls = Array.from(document.querySelectorAll("button, a")).map((node) => {
      const style = getComputedStyle(node);
      const label = textOf(node);
      if (label.length < 2 || label.length > 32) return null;
      const bg = hexOf(style.backgroundColor);
      const borderW = Number.parseFloat(style.borderTopWidth) || 0;
      const border = borderW >= 1 ? hexOf(style.borderTopColor) : null;
      const rect = node.getBoundingClientRect();
      const hidden = rect.width < 8 || rect.height < 8;
      const letters = label.replace(/[^A-Za-z]/g, "");
      const casing = letters && letters === letters.toUpperCase() ? "upper" : letters && letters === letters.toLowerCase() ? "lower" : "as-typed";
      return {
        fill: bg,
        text: hexOf(style.color),
        border,
        radius: Number.parseFloat(style.borderTopLeftRadius) || 0,
        padding: style.padding || "10px 16px",
        label,
        treatment: bg ? "fill" : border ? "outline" : "ghost",
        hasIcon: !!node.querySelector("svg") || /[→›»➔]/.test(label),
        casing,
        hidden,
      };
    }).filter(Boolean);
    const fills = controls.slice(0, 8).map((item) => { const copy = Object.assign({}, item); delete copy.hidden; return copy; });
    const buttonSource = controls.filter((item) => !item.hidden && !/^skip to\\b/i.test(item.label));
    const buttonFills = buttonSource.filter((item) => item.treatment === "fill").slice(0, 6).concat(buttonSource.filter((item) => item.treatment !== "fill").slice(0, 4)).map((item) => { const copy = Object.assign({}, item); delete copy.hidden; return copy; });
    const imgs = Array.from(document.querySelectorAll("header img, nav img, [class*='logo' i] img"));
    function named(pattern) {
      const hit = imgs.find((img) => pattern.test(((img.getAttribute("alt") || "") + " " + (img.className || "") + " " + (img.getAttribute("src") || ""))));
      return hit ? abs(hit.currentSrc || hit.getAttribute("src")) : null;
    }
    const linkNode = document.querySelector("main a, p a");
    return {
      title: document.title || "",
      description: description || "",
      headings,
      paragraphs,
      ctas,
      fonts: Array.from(new Set(fonts)).slice(0, 6),
      fontLinks,
      colors: Array.from(colors.entries()).map(([hex, count]) => ({ hex, count })).sort((a, b) => b.count - a.count).slice(0, 24),
      design: {
        surfaces: [surface(document.body, "body"), surface(document.querySelector("header"), "header")].concat(Array.from(document.querySelectorAll("section")).slice(0, 6).map((node) => surface(node, "section"))).filter(Boolean),
        fills,
        buttonFills,
        display: fontOf(document.querySelector("h1")) || fontOf(document.querySelector("h2")),
        text: fontOf(document.querySelector("p")) || fontOf(document.body),
        link: linkNode ? hexOf(getComputedStyle(linkNode).color) : null,
        logoLight: named(/light|white/i),
        logoDark: named(/dark/i),
      },
      logoUrl: abs((logoImg && (logoImg.currentSrc || logoImg.getAttribute("src"))) || null),
      logoSvg: logoSvg && logoSvg.outerHTML.length < 20000 ? logoSvg.outerHTML : null,
      icons,
      ogImage: abs(og ? og.getAttribute("content") : null),
      links: Array.from(document.querySelectorAll("a[href]")).map((node) => node.href),
      customerLogos: Array.from(new Set(Array.from(document.querySelectorAll("main img, section img")).filter((img) => !img.closest("header, nav, footer")).map((img) => (img.getAttribute("alt") || "").replace(/\\s*(logo|logotype|icon)\\s*$/i, "").trim()).filter((alt) => alt.length > 1 && alt.length < 40 && !/^(image|photo|picture|screenshot|avatar|hero)/i.test(alt)))).slice(0, 24),
    };
  `) as () => PageFacts);
}

function pickPages(home: string, links: string[]): string[] {
  const want = [/pricing/i, /product|features|platform|solutions/i, /customers|case-stud|stories/i];
  const found: string[] = [];
  for (const pattern of want) {
    const match = links.find((href) => sameSite(home, href) && pattern.test(href) && href !== home && !found.includes(href));
    if (match) found.push(match.split("#")[0]);
  }
  return found.slice(0, 3);
}

const PROFILE_PROMPT = [
  "You read the crawled pages of one company's website and describe the business for an ad generator.",
  "Use only what the pages say. Leave a field empty rather than guess. Never invent numbers, prices or customers.",
  "JSON only, no markdown:",
  '{"summary":"one sentence: what the company is and does","sellsTo":"b2b|b2c|both","category":"","audience":"","voice":"how they write, in one sentence",',
  '"products":[{"name":"","detail":"one line","price":"as written on the site, or empty"}],',
  '"buyers":[{"name":"segment, e.g. Heads of marketing at SaaS scale-ups","detail":"why they buy","share":"rough percent of buyers as a number, or null"}],',
  '"positioning":"how they place themselves against the alternatives","problem":"the problem they solve","edge":"what they claim only they do",',
  '"claims":["promises they make"],"proof":["numbers, awards, ratings, named results, exactly as written"],"customers":["customer company names shown on the site"]}',
  "At most 8 products, 4 buyer segments, 5 claims, 5 proof lines and 12 customers.",
].join("\n");

type ProfileAnswer = {
  summary?: string; sellsTo?: string; category?: string; audience?: string; voice?: string;
  products?: { name?: string; detail?: string; price?: string }[];
  buyers?: { name?: string; detail?: string; share?: number | string | null }[];
  positioning?: string; problem?: string; edge?: string;
  claims?: string[]; proof?: string[]; customers?: string[];
};

async function summarize(kit: BrandKit, notes: string, logoAlts: string[]): Promise<void> {
  const composed = await composeText(PROFILE_PROMPT, notes, { json: true, maxOutputTokens: 8192 }).catch(() => null);
  const text = composed?.text ?? null;
  if (!text || composed?.provider === "mock") {
    kit.business.customers = logoAlts.slice(0, 12);
    return;
  }
  try {
    const parsed = JSON.parse(text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1)) as ProfileAnswer;
    if (parsed.voice) kit.voice = parsed.voice.slice(0, 320);
    if (parsed.audience) kit.audience = parsed.audience.slice(0, 200);
    if (parsed.category) kit.category = parsed.category.slice(0, 120);
    if (parsed.claims?.length) kit.claims = parsed.claims.map(String).slice(0, 5);
    if (parsed.proof?.length) kit.proof = parsed.proof.map(String).slice(0, 5);
    const share = (value: unknown) => {
      const number = typeof value === "number" ? value : Number.parseFloat(String(value ?? ""));
      return Number.isFinite(number) && number > 0 ? number : null;
    };
    kit.business = coerceBusiness({
      ...kit.business,
      summary: parsed.summary,
      sellsTo: parsed.sellsTo,
      products: parsed.products,
      buyers: (parsed.buyers ?? []).map((item) => ({ ...item, share: share(item.share) })),
      positioning: parsed.positioning,
      problem: parsed.problem,
      edge: parsed.edge,
      customers: Array.from(new Set([...(parsed.customers ?? []).map(String), ...logoAlts])).slice(0, 12),
    });
    kit.summaryProvider = composed?.provider === "anthropic" ? "anthropic" : "gemini";
    kit.notes.push(composed?.provider === "anthropic"
      ? "The business profile was summarized by Claude from the crawled pages."
      : "The business profile was summarized by Gemini from the crawled pages.");
  } catch {
    kit.business.customers = logoAlts.slice(0, 12);
  }
}

/** Crawl a public site in a headless browser and return a reviewable brand kit. */
export async function* extractBrandKit(website: string, figmaUrl: string | null): AsyncGenerator<ExtractEvent> {
  const url = publicSiteUrl(website);
  if (!url) {
    yield { error: "Use a public http(s) website." };
    return;
  }
  yield { stage: "Opening the homepage" };
  // A serverless function has a hard time limit; extra pages are dropped before the summary is at risk.
  const started = Date.now();
  const elapsed = () => Date.now() - started;
  const browser = await launchBrowser();
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, userAgent: CHROME });
    await page.goto(url.toString(), { waitUntil: "domcontentloaded", timeout: 25000 });
    await page.waitForTimeout(1200);
    await dismissCookies(page);
    yield { stage: "Reading color, type, and the logo" };
    const home = await readPage(page);
    const earlyName = (home.title || url.hostname).replace(/\s+[|–—-].*$/, "").trim().slice(0, 80) || url.hostname;
    const earlyLogo: KitLogo = {
      primary: home.logoSvg ? `data:image/svg+xml;charset=utf-8,${encodeURIComponent(home.logoSvg)}` : home.logoUrl,
      light: home.design.logoLight,
      dark: home.design.logoDark,
      icon: home.icons[0] || null,
    };
    yield {
      found: {
        name: earlyName,
        logo: earlyLogo,
        colors: assignColors({ surfaces: home.design.surfaces, fills: home.design.fills, link: home.design.link }),
        fonts: assignFonts(home.design.display, home.design.text, home.fontLinks),
        buttons: assignButtons(home.design.buttonFills),
      },
    };
    yield { stage: "Photographing the page" };
    const heroShot = await page.screenshot({ type: "jpeg", quality: 60, timeout: 15000 });
    const scrollHeight = await page.evaluate(() => document.body.scrollHeight);
    // Only the top 1700px of the long shot is kept, so the browser never paints the whole page.
    const fullShot = await page
      .screenshot({ type: "jpeg", quality: 40, fullPage: true, clip: { x: 0, y: 0, width: 1280, height: Math.max(800, Math.min(scrollHeight, 1700)) }, timeout: 15000 })
      .catch(() => heroShot);
    let productShot: Buffer | null = null;
    if (scrollHeight > 1100) {
      await page.evaluate((y) => window.scrollTo(0, y), Math.min(900, Math.round(scrollHeight * 0.35)));
      await page.waitForTimeout(300);
      productShot = await page.screenshot({ type: "jpeg", quality: 55, timeout: 10000 }).catch(() => null);
    }
    const extraPages: { url: string; facts: PageFacts }[] = [];
    const nextUrls = pickPages(page.url(), home.links);
    if (nextUrls.length) yield { stage: "Opening pricing and product pages" };
    for (const next of nextUrls) {
      const left = 75000 - elapsed();
      if (left < 8000) break;
      try {
        await page.goto(next, { waitUntil: "domcontentloaded", timeout: Math.min(20000, left) });
        await page.waitForTimeout(700);
        extraPages.push({ url: page.url(), facts: await readPage(page) });
      } catch {
        // A missing pricing page does not drop the homepage kit.
      }
    }
    const designColors = assignColors({ surfaces: home.design.surfaces, fills: home.design.fills, link: home.design.link });
    const fallback = classifyPalette(home.colors).map((item) => ({
      hex: item.hex,
      role: item.role === "background" ? "background" as const : item.role === "text" ? "highlight" as const : "accent" as const,
      surface: item.role === "background" ? (item.hex.toLowerCase() > "#888888" ? "light" as const : "dark" as const) : null,
      textOn: item.role === "background" ? "#111111" : null,
      usage: item.role === "background" ? "page" as const : "cta" as const,
    }));
    const colors = designColors.length ? designColors : fallback;
    const headings = uniqueTexts([...home.headings, ...extraPages.flatMap((item) => item.facts.headings)]).slice(0, 8);
    const rawCtas = [...home.ctas, ...extraPages.flatMap((item) => item.facts.ctas)];
    const preferred = rawCtas.filter((item) => /get started|start |sign up|book|try |contact|request|join|open |demo/i.test(item));
    const ctas = uniqueTexts(preferred.length ? preferred : rawCtas.filter((item) => !/^(product|resources|customers|pricing|now|changelog|skip to content|login|log in)$/i.test(item))).slice(0, 6);
    const primaryLogo = home.logoSvg
      ? `data:image/svg+xml;charset=utf-8,${encodeURIComponent(home.logoSvg)}`
      : home.logoUrl;
    const screenshots = [await jpegData(heroShot)];
    if (productShot) screenshots.push(await jpegData(productShot));
    screenshots.push(await jpegData(fullShot, 1700));
    yield {
      found: {
        visual: {
          kind: guessVisual(home.headings),
          notes: "Style reference from the homepage and product area. The ad visual is generated from this, not pasted in.",
          references: screenshots.slice(0, 3),
        },
      },
    };
    const name = (home.title || url.hostname).replace(/\s+[|–—-].*$/, "").trim().slice(0, 80) || url.hostname;
    const tagline = home.headings[0] || home.description.slice(0, 180);
    const fonts = assignFonts(home.design.display, home.design.text, [...home.fontLinks, ...extraPages.flatMap((item) => item.facts.fontLinks)]);
    const buttons = assignButtons(home.design.buttonFills);
    const kit: BrandKit = {
      ...blankKitFields(),
      brandId: url.hostname.replace(/^www\./, ""),
      name,
      website: url.toString(),
      figmaUrl,
      colors,
      fonts,
      buttons,
      logo: {
        primary: primaryLogo,
        light: home.design.logoLight,
        dark: home.design.logoDark,
        icon: home.icons[0] || null,
      },
      visual: {
        kind: guessVisual(headings),
        notes: "Style reference from the homepage and product area. The ad visual is generated from this, not pasted in.",
        references: screenshots.slice(0, 3),
      },
      headlines: headings,
      tagline,
      ctas,
      pages: [url.toString(), ...extraPages.map((item) => item.url)],
      voice: home.paragraphs[0] || home.description.slice(0, 280) || tagline,
      summaryProvider: "extracted",
      source: "extracted",
      notes: [
        primaryLogo ? "Primary logo from the header." : "No header logo was found. Upload one.",
        colors.some((item) => item.role === "background") ? "Background colors come from page and section surfaces, with the text color on each." : "No surface color was readable.",
        buttons.length ? "Buttons were read from call-to-action elements." : "No button style was readable.",
      ],
    };
    const logoAlts = Array.from(new Set([...home.customerLogos, ...extraPages.flatMap((item) => item.facts.customerLogos)])).filter((alt) => alt.toLowerCase() !== kit.name.toLowerCase()).slice(0, 16);
    const corpus = [
      `Title: ${home.title}`,
      `Description: ${home.description}`,
      `Headlines: ${headings.join(" | ")}`,
      `Paragraphs: ${[...home.paragraphs, ...extraPages.flatMap((item) => item.facts.paragraphs)].slice(0, 8).join(" | ")}`,
      `CTAs: ${ctas.join(" | ")}`,
      `Prices and plans: ${extraPages.filter((item) => /pricing/i.test(item.url)).flatMap((item) => [...item.facts.headings, ...item.facts.paragraphs]).slice(0, 10).join(" | ")}`,
      `Customer logos on the page: ${logoAlts.join(", ")}`,
      `Other pages read: ${extraPages.map((item) => item.url).join(", ")}`,
    ].join("\n");
    yield { stage: "Working out what you sell and to whom" };
    await summarize(kit, corpus, logoAlts);
    if (home.headings.length === 0 && home.colors.length < 3) {
      kit.notes.unshift("The site returned almost no page content. It may be parked, blocked, or still loading.");
    }
    if (kit.summaryProvider === "extracted") {
      kit.claims = headings.slice(0, 4);
      kit.notes.push("Voice is a line from the site. A model summary needs GEMINI_API_KEY.");
    }
    yield { kit };
  } finally {
    await browser.close().catch(() => undefined);
  }
}

export async function extractBrandKitOnce(website: string, figmaUrl: string | null): Promise<BrandKit> {
  let kit: BrandKit | null = null;
  let error = "";
  for await (const event of extractBrandKit(website, figmaUrl)) {
    if ("kit" in event) kit = event.kit;
    if ("error" in event) error = event.error;
  }
  if (kit) return kit;
  if (error) throw new Error(error);
  return mockKit(website, figmaUrl);
}
