import type { BrandKit, KitColor, KitFont } from "@/lib/generate/types";
import { blankKitFields } from "@/lib/generate/types";

export function publicSiteUrl(raw: string): URL | null {
  try {
    const url = new URL(raw.trim().startsWith("http") ? raw.trim() : `https://${raw.trim()}`);
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    const host = url.hostname.toLowerCase();
    if (host === "localhost" || host.endsWith(".local") || host.endsWith(".internal")) return null;
    if (/^(127\.|10\.|192\.168\.|169\.254\.|0\.0\.0\.0)/.test(host)) return null;
    return url;
  } catch {
    return null;
  }
}

function meta(html: string, key: string): string | null {
  const pattern = new RegExp(`<meta[^>]+(?:name|property)=["']${key}["'][^>]+content=["']([^"']+)["']`, "i");
  const swapped = new RegExp(`<meta[^>]+content=["']([^"']+)["'][^>]+(?:name|property)=["']${key}["']`, "i");
  return html.match(pattern)?.[1] ?? html.match(swapped)?.[1] ?? null;
}

export function kitFromHtml(url: URL, html: string): BrandKit {
  const title = html.match(/<title>([^<]+)<\/title>/i)?.[1]?.trim() || url.hostname.replace(/^www\./, "");
  const description = meta(html, "description") || meta(html, "og:description") || "";
  const theme = meta(html, "theme-color");
  const image = meta(html, "og:image");
  const icon = html.match(/<link[^>]+rel=["'][^"']*icon[^"']*["'][^>]+href=["']([^"']+)["']/i)?.[1] ?? null;
  const fontsFound = [...html.matchAll(/fonts\.googleapis\.com\/css2?\?family=([^"'&]+)/gi)].map((match) => decodeURIComponent(match[1]).replace(/\+/g, " ")).slice(0, 3);
  const absolute = (value: string | null) => {
    if (!value) return null;
    try { return new URL(value, url).toString(); } catch { return null; }
  };
  const colors: KitColor[] = [
    { hex: theme || "#f4efe6", role: "background", surface: "light", textOn: "#1c2430", usage: "page" },
    { hex: "#1c2430", role: "accent", surface: null, textOn: "#ffffff", usage: "cta" },
  ];
  const fonts: KitFont[] = (fontsFound.length ? fontsFound : ["Georgia"]).slice(0, 2).map((family, index) => ({
    role: index === 0 ? "display" as const : "text" as const,
    family,
    weight: index === 0 ? 500 : 400,
    sizePx: null,
    letterSpacing: null,
    source: "google" as const,
    cssUrl: null,
  }));
  return {
    brandId: url.hostname,
    name: title.replace(/\s+[|–-].*$/, "").slice(0, 80),
    website: url.toString(),
    figmaUrl: null,
    ...blankKitFields(),
    colors,
    fonts,
    logo: { primary: absolute(icon), light: null, dark: null, icon: absolute(icon) },
    visual: { kind: "mixed", notes: description.slice(0, 180), references: [absolute(image)].filter((item): item is string => Boolean(item)) },
    voice: description.slice(0, 240) || "Clear, specific, and concrete.",
    tagline: description.slice(0, 180),
    source: "scraped",
    notes: ["A thin HTML read. The onboarding crawl uses a browser instead."],
  };
}

export function mockKit(website: string, figmaUrl: string | null): BrandKit {
  const url = publicSiteUrl(website);
  const host = url?.hostname.replace(/^www\./, "") || "Brand";
  const name = host.split(".")[0]?.replace(/^\w/, (char) => char.toUpperCase()) || "Brand";
  return {
    brandId: host,
    name,
    website: url?.toString() || website,
    figmaUrl,
    ...blankKitFields(),
    colors: [
      { hex: "#f4efe6", role: "background", surface: "light", textOn: "#1c2430", usage: "page" },
      { hex: "#123047", role: "background", surface: "dark", textOn: "#f7f4ee", usage: "section" },
      { hex: "#e4572e", role: "accent", surface: null, textOn: "#ffffff", usage: "cta" },
    ],
    fonts: [
      { role: "display", family: "Georgia", weight: 500, sizePx: null, letterSpacing: null, source: "system", cssUrl: null },
      { role: "text", family: "Arial", weight: 400, sizePx: null, letterSpacing: null, source: "system", cssUrl: null },
    ],
    voice: "Direct, specific, and free of filler.",
    source: "mock",
    notes: [
      "Mock kit. The page could not be read, or no scraper result was available.",
      figmaUrl ? "The Figma link is saved. Reading a Figma file needs a Figma token, which is not set." : "No Figma link.",
    ],
  };
}

export async function scrapeBrandKit(website: string, figmaUrl: string | null): Promise<BrandKit> {
  const url = publicSiteUrl(website);
  if (!url) return mockKit(website, figmaUrl);
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(8000), headers: { "User-Agent": "BrandkinBot/0.1" } });
    if (!response.ok) return mockKit(website, figmaUrl);
    const html = (await response.text()).slice(0, 400_000);
    const kit = kitFromHtml(url, html);
    kit.figmaUrl = figmaUrl;
    if (figmaUrl) kit.notes.push("The Figma link is saved. Reading a Figma file needs a Figma token, which is not set.");
    return kit;
  } catch {
    return mockKit(website, figmaUrl);
  }
}
