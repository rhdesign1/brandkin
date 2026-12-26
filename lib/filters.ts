import type { BinaryMode, FacetMode, Filters, SimilarAxis, SortKey } from "@/lib/types";

export function defaultFilters(): Filters {
  return {
    q: "",
    archetype: [],
    archetypeMode: "any",
    hook: [],
    hookMode: "any",
    industry: [],
    industryMode: "any",
    platform: [],
    platformMode: "any",
    format: [],
    formatMode: "any",
    layout: [],
    layoutMode: "any",
    offer: [],
    offerMode: "any",
    funnel: [],
    funnelMode: "any",
    cta: [],
    ctaMode: "any",
    background: [],
    backgroundMode: "any",
    typography: [],
    typographyMode: "any",
    density: [],
    densityMode: "any",
    video: [],
    videoMode: "any",
    aspect: [],
    aspectMode: "any",
    stage: [],
    stageMode: "any",
    visual: [],
    visualMode: "any",
    tone: [],
    toneMode: "any",
    proof: [],
    proofMode: "any",
    persona: [],
    personaMode: "any",
    color: [],
    colorMode: "any",
    flag: [],
    flagMode: "any",
    minRun: null,
    minQuality: null,
    company: "",
    includeFlagged: false,
    includeSlop: false,
    untagged: null,
    review: [],
    sort: "relevance",
    collapse: false,
    maxPerCompany: null,
    page: 1,
    brief: false,
    ad: null,
    similar: null,
    axis: "structure",
  };
}

function recordToParams(input: Record<string, string | string[] | undefined>): URLSearchParams {
  const sp = new URLSearchParams();
  for (const [key, value] of Object.entries(input)) {
    if (Array.isArray(value)) {
      for (const item of value) sp.append(key, item);
    } else if (value != null) sp.set(key, value);
  }
  return sp;
}

function strings(sp: URLSearchParams, key: string): string[] {
  const raw = sp.get(key);
  if (!raw) return [];
  return raw.split(",").map((part) => part.trim()).filter(Boolean);
}

function ints(sp: URLSearchParams, key: string): number[] {
  return strings(sp, key)
    .map((part) => Number(part))
    .filter((value) => Number.isInteger(value) && value > 0);
}

function mode3(value: string | null): FacetMode {
  return value === "all" || value === "none" ? value : "any";
}

function mode2(value: string | null): BinaryMode {
  return value === "none" ? "none" : "any";
}

function positiveInt(value: string | null): number | null {
  if (!value) return null;
  const number = Number(value);
  return Number.isInteger(number) && number > 0 ? number : null;
}

const SORTS = new Set<SortKey>(["relevance", "quality", "run_days", "newest"]);
const AXES = new Set<SimilarAxis>(["visual", "structure", "text"]);

export function parseFilters(input: URLSearchParams | Record<string, string | string[] | undefined>): Filters {
  const sp = input instanceof URLSearchParams ? input : recordToParams(input);
  const filters = defaultFilters();
  filters.q = (sp.get("q") ?? "").trim();
  filters.archetype = ints(sp, "arch");
  filters.archetypeMode = mode2(sp.get("archMode"));
  filters.hook = strings(sp, "hook");
  filters.hookMode = mode2(sp.get("hookMode"));
  filters.industry = strings(sp, "ind");
  filters.industryMode = mode2(sp.get("indMode"));
  filters.platform = strings(sp, "plat");
  filters.platformMode = mode2(sp.get("platMode"));
  filters.format = strings(sp, "fmt");
  filters.formatMode = mode2(sp.get("fmtMode"));
  filters.layout = strings(sp, "lay");
  filters.layoutMode = mode2(sp.get("layMode"));
  filters.offer = strings(sp, "offer");
  filters.offerMode = mode2(sp.get("offerMode"));
  filters.funnel = strings(sp, "funnel");
  filters.funnelMode = mode2(sp.get("funnelMode"));
  filters.cta = strings(sp, "cta");
  filters.ctaMode = mode2(sp.get("ctaMode"));
  filters.background = strings(sp, "bg");
  filters.backgroundMode = mode2(sp.get("bgMode"));
  filters.typography = strings(sp, "typo");
  filters.typographyMode = mode2(sp.get("typoMode"));
  filters.density = strings(sp, "density");
  filters.densityMode = mode2(sp.get("densityMode"));
  filters.video = strings(sp, "video");
  filters.videoMode = mode2(sp.get("videoMode"));
  filters.aspect = strings(sp, "aspect");
  filters.aspectMode = mode2(sp.get("aspectMode"));
  filters.stage = strings(sp, "stage");
  filters.stageMode = mode2(sp.get("stageMode"));
  filters.visual = strings(sp, "vis");
  filters.visualMode = mode3(sp.get("visMode"));
  filters.tone = strings(sp, "tone");
  filters.toneMode = mode3(sp.get("toneMode"));
  filters.proof = strings(sp, "proof");
  filters.proofMode = mode3(sp.get("proofMode"));
  filters.persona = strings(sp, "persona");
  filters.personaMode = mode3(sp.get("personaMode"));
  filters.color = strings(sp, "color");
  filters.colorMode = mode3(sp.get("colorMode"));
  filters.flag = strings(sp, "flag");
  filters.flagMode = mode3(sp.get("flagMode"));
  filters.minRun = positiveInt(sp.get("minRun"));
  filters.minQuality = positiveInt(sp.get("minQ"));
  filters.company = (sp.get("company") ?? "").trim();
  filters.includeFlagged = sp.get("flagged") === "1";
  filters.includeSlop = sp.get("slop") === "1";
  filters.untagged = sp.get("untagged") || null;
  filters.review = strings(sp, "status");
  const sort = sp.get("sort") as SortKey | null;
  filters.sort = sort && SORTS.has(sort) ? sort : "relevance";
  filters.collapse = sp.get("collapse") === "1";
  filters.maxPerCompany = positiveInt(sp.get("maxCo"));
  filters.page = positiveInt(sp.get("page")) ?? 1;
  filters.brief = sp.get("brief") === "1";
  filters.ad = sp.get("ad") || null;
  filters.similar = sp.get("similar") || null;
  const axis = sp.get("axis") as SimilarAxis | null;
  filters.axis = axis && AXES.has(axis) ? axis : "structure";
  return filters;
}

function addList(sp: URLSearchParams, key: string, values: string[]) {
  if (values.length) sp.set(key, values.join(","));
}

function addMode(sp: URLSearchParams, key: string, mode: string) {
  if (mode !== "any") sp.set(key, mode);
}

export function toSearchParams(filters: Filters): URLSearchParams {
  const sp = new URLSearchParams();
  if (filters.q) sp.set("q", filters.q);
  addList(sp, "arch", filters.archetype.map(String));
  addMode(sp, "archMode", filters.archetypeMode);
  addList(sp, "hook", filters.hook);
  addMode(sp, "hookMode", filters.hookMode);
  addList(sp, "ind", filters.industry);
  addMode(sp, "indMode", filters.industryMode);
  addList(sp, "plat", filters.platform);
  addMode(sp, "platMode", filters.platformMode);
  addList(sp, "fmt", filters.format);
  addMode(sp, "fmtMode", filters.formatMode);
  addList(sp, "lay", filters.layout);
  addMode(sp, "layMode", filters.layoutMode);
  addList(sp, "offer", filters.offer);
  addMode(sp, "offerMode", filters.offerMode);
  addList(sp, "funnel", filters.funnel);
  addMode(sp, "funnelMode", filters.funnelMode);
  addList(sp, "cta", filters.cta);
  addMode(sp, "ctaMode", filters.ctaMode);
  addList(sp, "bg", filters.background);
  addMode(sp, "bgMode", filters.backgroundMode);
  addList(sp, "typo", filters.typography);
  addMode(sp, "typoMode", filters.typographyMode);
  addList(sp, "density", filters.density);
  addMode(sp, "densityMode", filters.densityMode);
  addList(sp, "video", filters.video);
  addMode(sp, "videoMode", filters.videoMode);
  addList(sp, "aspect", filters.aspect);
  addMode(sp, "aspectMode", filters.aspectMode);
  addList(sp, "stage", filters.stage);
  addMode(sp, "stageMode", filters.stageMode);
  addList(sp, "vis", filters.visual);
  addMode(sp, "visMode", filters.visualMode);
  addList(sp, "tone", filters.tone);
  addMode(sp, "toneMode", filters.toneMode);
  addList(sp, "proof", filters.proof);
  addMode(sp, "proofMode", filters.proofMode);
  addList(sp, "persona", filters.persona);
  addMode(sp, "personaMode", filters.personaMode);
  addList(sp, "color", filters.color);
  addMode(sp, "colorMode", filters.colorMode);
  addList(sp, "flag", filters.flag);
  addMode(sp, "flagMode", filters.flagMode);
  if (filters.minRun) sp.set("minRun", String(filters.minRun));
  if (filters.minQuality) sp.set("minQ", String(filters.minQuality));
  if (filters.company) sp.set("company", filters.company);
  if (filters.includeFlagged) sp.set("flagged", "1");
  if (filters.includeSlop) sp.set("slop", "1");
  if (filters.untagged) sp.set("untagged", filters.untagged);
  addList(sp, "status", filters.review);
  if (filters.sort !== "relevance") sp.set("sort", filters.sort);
  if (filters.collapse) sp.set("collapse", "1");
  if (filters.maxPerCompany) sp.set("maxCo", String(filters.maxPerCompany));
  if (filters.page > 1) sp.set("page", String(filters.page));
  if (filters.brief) sp.set("brief", "1");
  if (filters.ad) sp.set("ad", filters.ad);
  if (filters.similar) sp.set("similar", filters.similar);
  if (filters.similar && filters.axis !== "structure") sp.set("axis", filters.axis);
  return sp;
}

export function serialize(filters: Filters): string {
  return toSearchParams(filters).toString();
}

/** Identity of the result set. Ignores the open ad and the page so infinite scroll and the modal do not reset the grid. */
export function filterKey(filters: Filters): string {
  return serialize({ ...filters, ad: null, page: 1 });
}

export function href(filters: Filters, patch: Partial<Filters> = {}, path = "/"): string {
  const next: Filters = { ...filters, ...patch };
  if (patch.page == null) next.page = 1;
  const qs = serialize(next);
  return qs ? `${path}?${qs}` : path;
}

export function facetSelected(filters: Filters, key: string): string[] {
  switch (key) {
    case "archetype": return filters.archetype.map(String);
    case "hook_type": return filters.hook;
    case "industry_code": return filters.industry;
    case "platform": return filters.platform;
    case "format": return filters.format;
    case "layout": return filters.layout;
    case "offer_type": return filters.offer;
    case "funnel_stage": return filters.funnel;
    case "cta_type": return filters.cta;
    case "background_style": return filters.background;
    case "typography_style": return filters.typography;
    case "text_density": return filters.density;
    case "video_style": return filters.video;
    case "aspect_ratio": return filters.aspect;
    case "advertiser_stage": return filters.stage;
    case "visual_tags": return filters.visual;
    case "tone_tags": return filters.tone;
    case "proof_tags": return filters.proof;
    case "persona_tags": return filters.persona;
    case "color_tags": return filters.color;
    case "quality_flags": return filters.flag;
    default: return [];
  }
}

export function facetPatch(filters: Filters, key: string, value: string): Partial<Filters> {
  const next = toggleString(facetSelected(filters, key), value);
  switch (key) {
    case "archetype": return { archetype: next.map(Number) };
    case "hook_type": return { hook: next };
    case "industry_code": return { industry: next };
    case "platform": return { platform: next };
    case "format": return { format: next };
    case "layout": return { layout: next };
    case "offer_type": return { offer: next };
    case "funnel_stage": return { funnel: next };
    case "cta_type": return { cta: next };
    case "background_style": return { background: next };
    case "typography_style": return { typography: next };
    case "text_density": return { density: next };
    case "video_style": return { video: next };
    case "aspect_ratio": return { aspect: next };
    case "advertiser_stage": return { stage: next };
    case "visual_tags": return { visual: next };
    case "tone_tags": return { tone: next };
    case "proof_tags": return { proof: next };
    case "persona_tags": return { persona: next };
    case "color_tags": return { color: next };
    case "quality_flags": return { flag: next, includeFlagged: next.length ? true : filters.includeFlagged };
    default: return {};
  }
}

export function toggleString(list: string[], value: string): string[] {
  return list.includes(value) ? list.filter((item) => item !== value) : [...list, value];
}

export function toggleNumber(list: number[], value: number): number[] {
  return list.includes(value) ? list.filter((item) => item !== value) : [...list, value];
}

export function hiddenFields(filters: Filters): { name: string; value: string }[] {
  const sp = toSearchParams(filters);
  sp.delete("q");
  sp.delete("page");
  return [...sp.entries()].map(([name, value]) => ({ name, value }));
}

export function clearFacet(filters: Filters, key: string): Filters {
  const next: Filters = { ...filters, untagged: filters.untagged === key ? null : filters.untagged };
  switch (key) {
    case "archetype":
      next.archetype = [];
      next.archetypeMode = "any";
      break;
    case "hook_type":
      next.hook = [];
      next.hookMode = "any";
      break;
    case "industry_code":
      next.industry = [];
      next.industryMode = "any";
      break;
    case "platform":
      next.platform = [];
      next.platformMode = "any";
      break;
    case "format":
      next.format = [];
      next.formatMode = "any";
      break;
    case "layout":
      next.layout = [];
      next.layoutMode = "any";
      break;
    case "offer_type":
      next.offer = [];
      next.offerMode = "any";
      break;
    case "funnel_stage":
      next.funnel = [];
      next.funnelMode = "any";
      break;
    case "cta_type":
      next.cta = [];
      next.ctaMode = "any";
      break;
    case "background_style":
      next.background = [];
      next.backgroundMode = "any";
      break;
    case "typography_style":
      next.typography = [];
      next.typographyMode = "any";
      break;
    case "text_density":
      next.density = [];
      next.densityMode = "any";
      break;
    case "video_style":
      next.video = [];
      next.videoMode = "any";
      break;
    case "aspect_ratio":
      next.aspect = [];
      next.aspectMode = "any";
      break;
    case "advertiser_stage":
      next.stage = [];
      next.stageMode = "any";
      break;
    case "visual_tags":
      next.visual = [];
      next.visualMode = "any";
      break;
    case "tone_tags":
      next.tone = [];
      next.toneMode = "any";
      break;
    case "proof_tags":
      next.proof = [];
      next.proofMode = "any";
      break;
    case "persona_tags":
      next.persona = [];
      next.personaMode = "any";
      break;
    case "color_tags":
      next.color = [];
      next.colorMode = "any";
      break;
    case "quality_flags":
      next.flag = [];
      next.flagMode = "any";
      break;
    default:
      break;
  }
  return next;
}
