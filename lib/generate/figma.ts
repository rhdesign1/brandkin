import { assignButtons, assignColors, assignFonts, figmaFileKey, guessVisual, luminance } from "@/lib/generate/kit-shape";
import { blankKitFields, emptyLogo, type BrandKit, type KitColor } from "@/lib/generate/types";

type FigmaColor = { r: number; g: number; b: number; a?: number };
type FigmaNode = {
  name?: string;
  type?: string;
  fills?: { type?: string; color?: FigmaColor; visible?: boolean }[];
  strokes?: { type?: string; color?: FigmaColor }[];
  cornerRadius?: number;
  style?: { fontFamily?: string; fontWeight?: number; fontSize?: number; letterSpacing?: number };
  characters?: string;
  children?: FigmaNode[];
};

function hexFromFigma(color: FigmaColor | undefined): string | null {
  if (!color) return null;
  const channel = (value: number) => Math.max(0, Math.min(255, Math.round(value * 255))).toString(16).padStart(2, "0");
  return `#${channel(color.r)}${channel(color.g)}${channel(color.b)}`;
}

async function figmaGet<T>(path: string, token: string): Promise<T> {
  const response = await fetch(`https://api.figma.com${path}`, {
    headers: { "X-Figma-Token": token },
    signal: AbortSignal.timeout(20000),
  });
  if (!response.ok) throw new Error(`Figma returned ${response.status}.`);
  return response.json() as Promise<T>;
}

/** Read color styles, text styles, and button or logo components from a Figma file. */
export async function kitFromFigma(figmaUrl: string): Promise<BrandKit> {
  const token = process.env.FIGMA_ACCESS_TOKEN?.trim();
  const key = figmaFileKey(figmaUrl);
  if (!key) throw new Error("That Figma link does not include a file key.");
  if (!token) throw new Error("Reading a Figma file needs FIGMA_ACCESS_TOKEN on the server. A website URL works without it.");
  const styles = await figmaGet<{ meta?: { styles?: { node_id: string; name: string; style_type: string }[] } }>(`/v1/files/${key}/styles`, token);
  const styleList = styles.meta?.styles ?? [];
  const ids = styleList.map((item) => item.node_id).filter(Boolean).slice(0, 30);
  const components = await figmaGet<{ meta?: { components?: { node_id: string; name: string }[] } }>(`/v1/files/${key}/components`, token).catch(() => ({ meta: { components: [] as { node_id: string; name: string }[] } }));
  const named = (components.meta?.components ?? []).filter((item) => /button|logo|icon|mark/i.test(item.name)).slice(0, 8);
  const nodeIds = [...ids, ...named.map((item) => item.node_id)].filter(Boolean);
  const nodes = nodeIds.length
    ? await figmaGet<{ nodes?: Record<string, { document?: FigmaNode }> }>(`/v1/files/${key}/nodes?ids=${encodeURIComponent(nodeIds.join(","))}`, token)
    : { nodes: {} };
  const surfaces: { bg: string; text: string | null; where: string }[] = [];
  const fills: { fill: string | null; text: string | null; treatment: "fill" | "outline" | "ghost" }[] = [];
  const displayFonts: { family: string; weight: number; sizePx: number | null; letterSpacing: string | null }[] = [];
  const textFonts: typeof displayFonts = [];
  for (const style of styleList) {
    const doc = nodes.nodes?.[style.node_id]?.document;
    const fill = hexFromFigma(doc?.fills?.find((item) => item.type === "SOLID" && item.visible !== false)?.color);
    const name = style.name.toLowerCase();
    if (style.style_type === "FILL" && fill) {
      if (/background|surface|bg|canvas/.test(name)) surfaces.push({ bg: fill, text: luminance(fill) > 0.62 ? "#111111" : "#ffffff", where: /dark/.test(name) ? "section" : "body" });
      else if (/accent|primary|brand|cta|highlight/.test(name)) fills.push({ fill, text: "#ffffff", treatment: "fill" });
    }
    if (style.style_type === "TEXT" && doc?.style?.fontFamily) {
      const font = { family: doc.style.fontFamily, weight: doc.style.fontWeight || 400, sizePx: doc.style.fontSize ?? null, letterSpacing: doc.style.letterSpacing != null ? `${doc.style.letterSpacing}px` : null };
      if (/heading|display|title|h1/.test(name)) displayFonts.push(font);
      else textFonts.push(font);
    }
  }
  const buttonNodes = named.filter((item) => /button/i.test(item.name));
  const rawButtons = buttonNodes.map((item) => {
    const doc = nodes.nodes?.[item.node_id]?.document;
    const fill = hexFromFigma(doc?.fills?.find((paint) => paint.type === "SOLID")?.color);
    const border = hexFromFigma(doc?.strokes?.[0]?.color);
    const radius = doc?.cornerRadius ?? 8;
    return { fill, text: fill && luminance(fill) > 0.6 ? "#111111" : "#ffffff", border, radius, padding: "12px 18px", label: item.name, treatment: fill ? "fill" as const : border ? "outline" as const : "ghost" as const, hasIcon: /arrow|icon/i.test(item.name), casing: "as-typed" as const };
  });
  const logoNodes = named.filter((item) => /logo|icon|mark/i.test(item.name)).slice(0, 4);
  const logo = emptyLogo();
  if (logoNodes.length) {
    const image = await figmaGet<{ images?: Record<string, string | null> }>(`/v1/images/${key}?ids=${encodeURIComponent(logoNodes.map((item) => item.node_id).join(","))}&format=svg`, token).catch(() => ({ images: {} as Record<string, string | null> }));
    const images: Record<string, string | null> = image.images ?? {};
    for (const node of logoNodes) {
      const url = images[node.node_id];
      if (!url) continue;
      const svg = await fetch(url).then((response) => response.text()).catch(() => "");
      const stored = svg.trim().startsWith("<svg") ? `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}` : url;
      if (/icon|mark/i.test(node.name) && !logo.icon) logo.icon = stored;
      else if (/light|white/i.test(node.name) && !logo.light) logo.light = stored;
      else if (/dark/i.test(node.name) && !logo.dark) logo.dark = stored;
      else if (!logo.primary) logo.primary = stored;
    }
  }
  const colors = assignColors({ surfaces, fills, link: null });
  const fonts = assignFonts(displayFonts[0] ?? null, textFonts[0] ?? displayFonts[0] ?? null, []);
  return {
    ...blankKitFields(),
    brandId: key,
    name: "Figma kit",
    website: "",
    figmaUrl,
    colors,
    fonts,
    buttons: assignButtons(rawButtons),
    logo,
    visual: { kind: guessVisual([]), notes: "Style reference from the Figma file. The ad visual is generated, not copied from the file.", references: [] },
    source: "figma",
    voice: "",
    notes: ["Colors, type, buttons, and logo were read from Figma styles and components."],
  };
}
