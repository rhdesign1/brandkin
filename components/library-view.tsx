import Link from "next/link";
import { Creative } from "@/components/creative";
import { FilterDrawer } from "@/components/filter-drawer";
import { Hotkeys } from "@/components/hotkeys";
import { ReferenceButton, ReferenceTray, SavedViews } from "@/components/references";
import { SearchBox } from "@/components/search-box";
import { Header } from "@/components/header";
import { Badge, ScrollArea, Separator } from "@/components/primitives";
import { clearFacet, hiddenFields, href, toggleString } from "@/lib/filters";
import { archetypeLabel, facetOf, FORMATS, taxonomy, valueLabel } from "@/lib/taxonomy";
import type { Ad, FacetCount, Filters, QueryResult } from "@/lib/types";

const numberFormat = new Intl.NumberFormat("en");

const SIDEBAR: { key: string; label: string; open: boolean; multi: boolean }[] = [
  { key: "archetype", label: "Archetype", open: true, multi: false },
  { key: "hook_type", label: "Hook", open: true, multi: false },
  { key: "industry_code", label: "Industry", open: true, multi: false },
  { key: "platform", label: "Platform", open: true, multi: false },
  { key: "format", label: "Format", open: true, multi: false },
  { key: "visual_tags", label: "Visual elements", open: true, multi: true },
  { key: "offer_type", label: "Offer", open: false, multi: false },
  { key: "persona_tags", label: "Persona", open: false, multi: true },
  { key: "proof_tags", label: "Proof", open: false, multi: true },
  { key: "layout", label: "Layout", open: false, multi: false },
  { key: "background_style", label: "Background", open: false, multi: false },
  { key: "color_tags", label: "Colour", open: false, multi: true },
  { key: "tone_tags", label: "Tone", open: false, multi: true },
  { key: "typography_style", label: "Typography", open: false, multi: false },
  { key: "text_density", label: "Text density", open: false, multi: false },
  { key: "cta_type", label: "CTA", open: false, multi: false },
  { key: "funnel_stage", label: "Funnel", open: false, multi: false },
  { key: "aspect_ratio", label: "Aspect ratio", open: false, multi: false },
  { key: "video_style", label: "Video style", open: false, multi: false },
  { key: "advertiser_stage", label: "Advertiser stage", open: false, multi: false },
  { key: "quality_flags", label: "Quality flags", open: false, multi: true },
];

function valuesFor(key: string): { code: string; label: string }[] {
  if (key === "archetype") return taxonomy.archetypes.map((item) => ({ code: String(item.no), label: archetypeLabel(item.no) }));
  if (key === "format") return FORMATS.map((format) => ({ code: format, label: valueLabel("format", format) }));
  return (facetOf(key)?.values ?? []).map((value) => ({ code: value.code, label: value.label_en }));
}

function selected(filters: Filters, key: string): string[] {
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

function modeOf(filters: Filters, key: string): string {
  switch (key) {
    case "archetype": return filters.archetypeMode;
    case "hook_type": return filters.hookMode;
    case "industry_code": return filters.industryMode;
    case "platform": return filters.platformMode;
    case "format": return filters.formatMode;
    case "layout": return filters.layoutMode;
    case "offer_type": return filters.offerMode;
    case "funnel_stage": return filters.funnelMode;
    case "cta_type": return filters.ctaMode;
    case "background_style": return filters.backgroundMode;
    case "typography_style": return filters.typographyMode;
    case "text_density": return filters.densityMode;
    case "video_style": return filters.videoMode;
    case "aspect_ratio": return filters.aspectMode;
    case "advertiser_stage": return filters.stageMode;
    case "visual_tags": return filters.visualMode;
    case "tone_tags": return filters.toneMode;
    case "proof_tags": return filters.proofMode;
    case "persona_tags": return filters.personaMode;
    case "color_tags": return filters.colorMode;
    case "quality_flags": return filters.flagMode;
    default: return "any";
  }
}

function toggled(filters: Filters, key: string, value: string): Partial<Filters> {
  const current = selected(filters, key);
  const next = toggleString(current, value);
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

function withMode(key: string, mode: string): Partial<Filters> {
  switch (key) {
    case "archetype": return { archetypeMode: mode as Filters["archetypeMode"] };
    case "hook_type": return { hookMode: mode as Filters["hookMode"] };
    case "industry_code": return { industryMode: mode as Filters["industryMode"] };
    case "platform": return { platformMode: mode as Filters["platformMode"] };
    case "format": return { formatMode: mode as Filters["formatMode"] };
    case "layout": return { layoutMode: mode as Filters["layoutMode"] };
    case "offer_type": return { offerMode: mode as Filters["offerMode"] };
    case "funnel_stage": return { funnelMode: mode as Filters["funnelMode"] };
    case "cta_type": return { ctaMode: mode as Filters["ctaMode"] };
    case "background_style": return { backgroundMode: mode as Filters["backgroundMode"] };
    case "typography_style": return { typographyMode: mode as Filters["typographyMode"] };
    case "text_density": return { densityMode: mode as Filters["densityMode"] };
    case "video_style": return { videoMode: mode as Filters["videoMode"] };
    case "aspect_ratio": return { aspectMode: mode as Filters["aspectMode"] };
    case "advertiser_stage": return { stageMode: mode as Filters["stageMode"] };
    case "visual_tags": return { visualMode: mode as Filters["visualMode"] };
    case "tone_tags": return { toneMode: mode as Filters["toneMode"] };
    case "proof_tags": return { proofMode: mode as Filters["proofMode"] };
    case "persona_tags": return { personaMode: mode as Filters["personaMode"] };
    case "color_tags": return { colorMode: mode as Filters["colorMode"] };
    case "quality_flags": return { flagMode: mode as Filters["flagMode"] };
    default: return {};
  }
}

function chips(filters: Filters): { label: string; patch: Partial<Filters> }[] {
  const items: { label: string; patch: Partial<Filters> }[] = [];
  if (filters.q) items.push({ label: `“${filters.q}”`, patch: { q: "" } });
  if (filters.similar) items.push({ label: `Similar · ${filters.axis}`, patch: { similar: null } });
  if (filters.untagged) {
    const facet = SIDEBAR.find((item) => item.key === filters.untagged);
    items.push({ label: `Untagged ${facet?.label ?? filters.untagged}`, patch: { untagged: null } });
  }
  if (filters.minRun) items.push({ label: `Running ${filters.minRun}d+`, patch: { minRun: null } });
  if (filters.company) items.push({ label: filters.company, patch: { company: "" } });
  for (const facet of SIDEBAR) {
    const mode = modeOf(filters, facet.key);
    for (const value of selected(filters, facet.key)) {
      const name = valueLabel(facet.key, value);
      const prefix = mode === "none" ? "Not " : mode === "all" ? "All · " : "";
      items.push({ label: `${prefix}${facet.label}: ${name}`, patch: toggled(filters, facet.key, value) });
    }
  }
  return items;
}

function countOf(counts: FacetCount[] | undefined, value: string): number {
  return counts?.find((item) => item.value === value)?.n ?? 0;
}

export async function LibraryView({
  filters,
  result,
  focus,
  similarTo,
  serveMedia,
}: {
  filters: Filters;
  result: QueryResult;
  focus: Ad | null;
  similarTo: Ad | null;
  serveMedia: boolean;
}) {
  const hidden = hiddenFields({ ...filters, ad: null });
  const start = result.total === 0 ? 0 : (result.page - 1) * result.pageSize + 1;
  const end = Math.min(result.total, start + result.ads.length - 1);
  const title = filters.brief ? "Brief" : filters.q ? `“${filters.q}”` : "All references";

  return (
    <>
      <Header search={<SearchBox q={filters.q} hidden={hidden} />} />
      <Hotkeys />
      <div className={focus ? "lg:grid lg:grid-cols-[18rem_minmax(0,1fr)] xl:grid-cols-[18rem_minmax(0,1fr)_26rem]" : "lg:grid lg:grid-cols-[18rem_minmax(0,1fr)]"}>
        <div className="hidden border-r border-border lg:block">
          <ScrollArea className="h-[calc(100vh-3.5rem)]"><FacetSidebar filters={filters} result={result} /></ScrollArea>
        </div>
        <main className="min-w-0 px-4 py-4 md:px-5">
          <div className="mb-3 md:hidden">
            <SearchBox q={filters.q} hidden={hidden} />
          </div>
          <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
            <div>
              <h1 className="text-base font-medium tracking-tight">{title}</h1>
              <p className="text-xs text-muted-foreground">
                {filters.brief
                  ? `${result.ads.length} contrasting references from ${numberFormat.format(result.matchCount)} matches`
                  : result.total
                    ? `${numberFormat.format(start)}–${numberFormat.format(end)} of ${numberFormat.format(result.total)}`
                    : "No matches"}
                {filters.maxPerCompany && result.total < result.matchCount ? ` · capped from ${numberFormat.format(result.matchCount)}` : ""}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-1">
              <FilterDrawer><FacetSidebar filters={filters} result={result} /></FilterDrawer>
              {([
                ["relevance", "Relevance"],
                ["quality", "Quality"],
                ["run_days", "Longest running"],
                ["newest", "Newest"],
              ] as const).map(([value, label]) => (
                <Link key={value} href={href(filters, { sort: value, ad: null })} data-on={filters.sort === value} className="rounded-full px-2.5 py-1 text-xs text-muted-foreground hover:bg-muted data-[on=true]:bg-primary data-[on=true]:text-primary-foreground">
                  {label}
                </Link>
              ))}
            </div>
          </div>
          {chips(filters).length ? (
            <div className="mb-3 flex flex-wrap gap-1.5">
              {chips(filters).map((chip) => (
                <Link key={chip.label} href={href(filters, { ...chip.patch, ad: null })} className="inline-flex items-center gap-1 rounded-full bg-card px-2.5 py-1 text-xs ring-1 ring-border">
                  {chip.label} <span aria-hidden>×</span>
                </Link>
              ))}
              <Link href="/" className="inline-flex items-center rounded-full px-2.5 py-1 text-xs text-muted-foreground hover:bg-muted">Clear all</Link>
            </div>
          ) : null}
          {filters.brief ? (
            <div className="mb-3 rounded-xl bg-brand px-3 py-2 text-sm text-brand-foreground">
              Six references chosen to differ in archetype, background, and brand.
            </div>
          ) : null}
          {similarTo ? (
            <div className="mb-3 rounded-xl bg-card px-3 py-2 text-sm ring-1 ring-border">
              More like <b>{similarTo.company}</b> by {filters.axis}. Similarity only reorders what the filters already kept.{" "}
              <Link href={href(filters, { similar: null })} className="underline">Clear</Link>
            </div>
          ) : null}
          <ReferenceTray />
          {result.ads.length === 0 ? (
            <div className="py-16 text-sm text-muted-foreground">
              <p>Nothing in the library matches.</p>
              <Link href="/" className="mt-2 inline-block underline">Back to the full library</Link>
            </div>
          ) : (
            <div className={filters.brief ? "grid grid-cols-[repeat(auto-fill,minmax(260px,1fr))] gap-3" : "grid grid-cols-[repeat(auto-fill,minmax(200px,1fr))] gap-3"}>
              {result.ads.map((ad) => (
                <Link key={ad.id} href={href(filters, { ad: ad.id, page: filters.page })} data-card data-open={filters.ad === ad.id} className="flex min-w-0 flex-col overflow-hidden rounded-xl bg-card text-card-foreground ring-1 ring-foreground/10 outline-none hover:ring-foreground focus-visible:ring-foreground data-[open=true]:ring-foreground">
                  <Creative ad={ad} serveMedia={serveMedia} />
                  <div className="flex flex-col gap-1 px-3 py-2.5">
                    <div className="flex items-baseline justify-between gap-2 text-xs">
                      <b className="truncate tracking-tight">{ad.company}</b>
                      <span className="text-muted-foreground">{ad.platform}</span>
                    </div>
                    <p className="line-clamp-3 text-sm leading-snug tracking-tight">{ad.hook || "No hook yet"}</p>
                    <p className="text-xs text-muted-foreground">
                      {archetypeLabel(ad.archetypeNo)}
                      {ad.layout ? ` · ${valueLabel("layout", ad.layout)}` : ""}
                      {ad.runDays != null ? ` · ${ad.runDays}d` : ""}
                      {ad.variantCount ? ` · +${ad.variantCount} variant${ad.variantCount === 1 ? "" : "s"}` : ""}
                    </p>
                  </div>
                </Link>
              ))}
            </div>
          )}
          {!filters.brief && result.total > result.pageSize ? (
            <div className="mt-4 flex gap-4 text-sm font-medium">
              {result.page > 1 ? <Link href={href(filters, { page: result.page - 1 })}>Previous</Link> : null}
              {result.page * result.pageSize < result.total ? <Link href={href(filters, { page: result.page + 1 })}>Next</Link> : null}
            </div>
          ) : null}
        </main>
        {focus ? (
          <aside className="border-t border-border bg-card xl:border-t-0 xl:border-l">
            <Detail ad={focus} filters={filters} serveMedia={serveMedia} />
          </aside>
        ) : null}
      </div>
    </>
  );
}

function FacetSidebar({ filters, result }: { filters: Filters; result: QueryResult }) {
  return (
    <div className="px-2 py-3">
      <p className="px-2 pb-2 text-xs text-muted-foreground">Counts ignore the selection in that facet, so the alternatives stay visible.</p>
      {SIDEBAR.map((facet) => {
        const options = valuesFor(facet.key);
        const counts = result.counts[facet.key] ?? [];
        const chosen = selected(filters, facet.key);
        const mode = modeOf(filters, facet.key);
        const active = options.filter((option) => countOf(counts, option.code) > 0);
        const quiet = options.filter((option) => countOf(counts, option.code) === 0);
        const modes = facet.multi ? ["any", "all", "none"] : ["any", "none"];
        return (
          <details key={facet.key} open={facet.open || chosen.length > 0} className="border-t border-border py-1">
            <summary className="flex cursor-pointer list-none items-center justify-between px-2 py-2 text-[11px] font-semibold tracking-wide uppercase">
              {facet.label}
              <span className="font-mono text-[10px] font-medium tracking-normal text-muted-foreground normal-case">{chosen.length || ""}</span>
            </summary>
            {facet.key === "visual_tags" ? <p className="px-2 pb-1 text-xs text-muted-foreground">Any, all, or none. All means every element is in the ad.</p> : null}
            {(chosen.length > 0 || facet.multi) && (
              <div className="flex gap-1 px-2 pb-1">
                {modes.map((item) => (
                  <Link key={item} href={href(filters, { ...withMode(facet.key, item), ad: null })} data-on={mode === item} className="rounded-full px-2 py-0.5 text-xs text-muted-foreground data-[on=true]:bg-primary data-[on=true]:text-primary-foreground">
                    {item === "any" ? "Any" : item === "all" ? "All" : "None"}
                  </Link>
                ))}
              </div>
            )}
            {active.map((option) => (
              <Link key={option.code} href={href(filters, { ...toggled(filters, facet.key, option.code), ad: null })} data-on={chosen.includes(option.code)} className="flex items-center justify-between gap-2 rounded-lg px-2 py-1 text-sm hover:bg-muted data-[on=true]:bg-primary data-[on=true]:text-primary-foreground">
                <span className="truncate">{option.label}</span>
                <span className="font-mono text-[11px] text-muted-foreground data-[on=true]:text-primary-foreground/70">{numberFormat.format(countOf(counts, option.code))}</span>
              </Link>
            ))}
            {!active.length ? <p className="px-2 py-1 text-xs text-muted-foreground">Nothing tagged in this set yet.</p> : null}
            <Link href={href(clearFacet(filters, facet.key), { untagged: filters.untagged === facet.key ? null : facet.key, ad: null })} data-on={filters.untagged === facet.key} className="flex items-center justify-between rounded-lg px-2 py-1 text-sm hover:bg-muted data-[on=true]:bg-primary data-[on=true]:text-primary-foreground">
              <span>Untagged</span>
              <span className="font-mono text-[11px] text-muted-foreground">{numberFormat.format(result.untagged[facet.key] ?? 0)}</span>
            </Link>
            {quiet.length ? (
              <details className="px-2 pb-1">
                <summary className="cursor-pointer py-1 text-xs text-muted-foreground">Unused values ({quiet.length})</summary>
                {quiet.map((option) => (
                  <Link key={option.code} href={href(filters, { ...toggled(filters, facet.key, option.code), ad: null })} className="flex items-center justify-between rounded-lg px-2 py-1 text-sm text-muted-foreground hover:bg-muted">
                    <span>{option.label}</span><span className="font-mono text-[11px]">0</span>
                  </Link>
                ))}
              </details>
            ) : null}
          </details>
        );
      })}
      <Separator className="my-2" />
      <div className="px-2">
        <p className="py-1 text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">Still running</p>
        <div className="flex flex-wrap gap-1">
          {[null, 30, 45, 60, 90].map((days) => (
            <Link key={String(days)} href={href(filters, { minRun: days, ad: null })} data-on={filters.minRun === days} className="rounded-full px-2 py-0.5 text-xs text-muted-foreground data-[on=true]:bg-primary data-[on=true]:text-primary-foreground">
              {days == null ? "Any" : `${days}d+`}
            </Link>
          ))}
        </div>
      </div>
      <div className="mt-2 px-2 text-sm">
        <ToggleRow href={href(filters, { collapse: !filters.collapse, ad: null })} label="Collapse variants" on={filters.collapse} />
        <ToggleRow href={href(filters, { maxPerCompany: filters.maxPerCompany ? null : 2, ad: null })} label="Max 2 per brand" on={Boolean(filters.maxPerCompany)} />
        <ToggleRow href={href(filters, { includeFlagged: !filters.includeFlagged, ad: null })} label="Include flagged" on={filters.includeFlagged} />
        <ToggleRow href={href(filters, { brief: !filters.brief, similar: null, ad: null })} label="Brief mode" on={filters.brief} />
      </div>
      <SavedViews />
    </div>
  );
}

function ToggleRow({ href: to, label, on }: { href: string; label: string; on: boolean }) {
  return (
    <Link href={to} className="flex items-center justify-between border-t border-border py-2">
      <span>{label}</span>
      <Badge variant={on ? "default" : "secondary"}>{on ? "On" : "Off"}</Badge>
    </Link>
  );
}

export function Detail({ ad, filters, serveMedia }: { ad: Ad; filters: Filters; serveMedia: boolean }) {
  const groups: [string, string[]][] = [
    ["Archetype", [ad.archetypeNo ? archetypeLabel(ad.archetypeNo) : "", ad.secondaryArchetype ? `Also ${archetypeLabel(ad.secondaryArchetype)}` : ""].filter(Boolean)],
    ["Hook", [ad.hookType, ad.hookType2].filter((value): value is string => Boolean(value)).map((value) => valueLabel("hook_type", value))],
    ["Offer", ad.offerType ? [valueLabel("offer_type", ad.offerType)] : []],
    ["Persona", ad.personaTags.map((value) => valueLabel("persona_tags", value))],
    ["Proof", ad.proofTags.map((value) => valueLabel("proof_tags", value))],
    ["Layout", ad.layout ? [valueLabel("layout", ad.layout)] : []],
    ["Visual", ad.visualTags.map((value) => valueLabel("visual_tags", value))],
    ["Background", ad.backgroundStyle ? [valueLabel("background_style", ad.backgroundStyle)] : []],
    ["Colour", ad.colorTags.map((value) => valueLabel("color_tags", value))],
    ["Type", ad.typographyStyle ? [valueLabel("typography_style", ad.typographyStyle)] : []],
    ["Tone", ad.toneTags.map((value) => valueLabel("tone_tags", value))],
    ["CTA", [ad.ctaType ? valueLabel("cta_type", ad.ctaType) : "", ad.cta ?? ""].filter(Boolean)],
    ["Industry", [ad.industryCode ? valueLabel("industry_code", ad.industryCode) : "", ad.industry ?? ""].filter(Boolean)],
  ];
  return (
    <div className="xl:max-h-[calc(100vh-3.5rem)] xl:overflow-auto">
      <Creative ad={ad} serveMedia={serveMedia} />
      <div className="px-4 py-4">
        <p className="text-[11px] tracking-widest text-muted-foreground uppercase">{ad.company} · {ad.platform} · {ad.format}</p>
        <h2 className="mt-1 font-serif text-3xl leading-none tracking-tight">{ad.hook || ad.company}</h2>
        <div className="mt-3 flex flex-wrap gap-1.5">
          <Link data-close-detail href={href(filters, { ad: null, page: filters.page })} className="rounded-full bg-muted px-2.5 py-1 text-xs">Close</Link>
          <Link href={`/ads/${ad.id}/edit`} className="rounded-full bg-muted px-2.5 py-1 text-xs">Edit tags</Link>
          <Link href={`/tag?id=${ad.id}`} className="rounded-full bg-muted px-2.5 py-1 text-xs">Tag next</Link>
          <Link href={href(filters, { similar: ad.id, axis: "structure", ad: null, brief: false })} className="rounded-full bg-primary px-2.5 py-1 text-xs text-primary-foreground">Structure</Link>
          <Link href={href(filters, { similar: ad.id, axis: "visual", ad: null, brief: false })} className="rounded-full bg-primary px-2.5 py-1 text-xs text-primary-foreground">Visual</Link>
          <Link href={href(filters, { similar: ad.id, axis: "text", ad: null, brief: false })} className="rounded-full bg-primary px-2.5 py-1 text-xs text-primary-foreground">Text</Link>
          <ReferenceButton reference={{ id: ad.id, company: ad.company, hook: ad.hook, archetypeNo: ad.archetypeNo, hookType: ad.hookType, layout: ad.layout }} />
          {ad.sourceUrl ? <a href={ad.sourceUrl} target="_blank" rel="noreferrer" className="rounded-full bg-muted px-2.5 py-1 text-xs">Source</a> : null}
        </div>
        <div className="mt-4 space-y-2 text-sm text-foreground/90">
          {ad.introText ? <p>{ad.introText}</p> : null}
          {ad.visualElements ? <p>{ad.visualElements}</p> : null}
          {ad.notes ? <p>{ad.notes}</p> : null}
          <p className="text-xs text-muted-foreground">
            {ad.reviewStatus.replaceAll("_", " ")}
            {ad.qualityScore ? ` · quality ${ad.qualityScore}/5` : ""}
            {ad.runDays != null ? ` · running ${ad.runDays} days` : ""}
            {ad.storageKey ? ` · ${ad.storageKey}` : ""}
          </p>
        </div>
        {groups.filter(([, values]) => values.length).map(([label, values]) => (
          <div key={label} className="mt-4">
            <h3 className="mb-1 text-[11px] font-semibold tracking-widest text-muted-foreground uppercase">{label}</h3>
            <div className="flex flex-wrap gap-1.5">{values.map((value) => <Badge key={value} variant="secondary">{value}</Badge>)}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
