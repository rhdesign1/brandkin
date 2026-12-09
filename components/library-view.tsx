import Link from "next/link";
import { AppShell, LibraryCrumb } from "@/components/app-shell";
import { Creative } from "@/components/creative";
import { GeneratePrompt } from "@/components/generate-prompt";
import { OnboardingGate } from "@/components/onboarding-gate";
import { LibraryBrowser } from "@/components/library-browser";
import { Hotkeys } from "@/components/hotkeys";
import { ReferenceButton, ReferenceTray } from "@/components/references";
import { FacetValueList } from "@/components/facet-values";
import { SearchBox } from "@/components/search-box";
import { Badge } from "@/components/primitives";
import { clerkConfigured } from "@/lib/auth";
import { pendingCandidateCount } from "@/lib/inbox";
import { ActiveFilterBar } from "@/components/active-filters";
import { clearFacet, filterKey, hiddenFields, href, toggleString } from "@/lib/filters";
import { FACET_ICON, ICON_STROKE } from "@/components/facet-icons";
import { archetypeLabel, ARCHETYPE_FULL, facetOf, FORMATS, taxonomy, valueLabel, valueTitle } from "@/lib/taxonomy";
import type { Ad, FacetCount, Filters, QueryResult } from "@/lib/types";
import { capabilities, type Plan } from "@/lib/plan";

const SIDEBAR: { key: string; label: string; open: boolean; multi: boolean }[] = [
  { key: "industry_code", label: "Industry", open: true, multi: false },
  { key: "archetype", label: "Archetype", open: true, multi: false },
  { key: "hook_type", label: "Hook", open: true, multi: false },
  { key: "platform", label: "Platform", open: true, multi: false },
  { key: "format", label: "Format", open: true, multi: false },
  { key: "color_tags", label: "Colour", open: true, multi: true },
];

function valuesFor(key: string): { code: string; label: string; title: string }[] {
  if (key === "archetype") return taxonomy.archetypes.map((item) => ({ code: String(item.no), label: archetypeLabel(item.no), title: ARCHETYPE_FULL[item.no] ?? archetypeLabel(item.no) }));
  if (key === "format") return FORMATS.map((format) => ({ code: format, label: valueLabel("format", format), title: valueTitle("format", format) }));
  return (facetOf(key)?.values ?? []).map((value) => ({ code: value.code, label: valueLabel(key, value.code), title: valueTitle(key, value.code) }));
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

function chips(filters: Filters): { label: string; title?: string; patch: Partial<Filters> }[] {
  const items: { label: string; title?: string; patch: Partial<Filters> }[] = [];
  if (filters.q) items.push({ label: `“${filters.q}”`, patch: { q: "" } });
  if (filters.similar) items.push({ label: `Similar · ${filters.axis}`, patch: { similar: null } });
  if (filters.includeSlop) items.push({ label: "Slop included", patch: { includeSlop: false } });
  if (filters.includeFlagged) items.push({ label: "Flagged included", patch: { includeFlagged: false } });
  if (filters.brief) items.push({ label: "Brief", patch: { brief: false } });
  if (filters.sort !== "relevance") items.push({ label: `Sort: ${filters.sort}`, patch: { sort: "relevance" } });
  if (filters.minQuality) items.push({ label: `Quality ≥ ${filters.minQuality}`, patch: { minQuality: null } });
  if (filters.minRun) items.push({ label: `Running ≥ ${filters.minRun} days`, patch: { minRun: null } });
  if (filters.collapse) items.push({ label: "One per variant", patch: { collapse: false } });
  if (filters.maxPerCompany) items.push({ label: `Max ${filters.maxPerCompany} per brand`, patch: { maxPerCompany: null } });
  for (const status of filters.review) {
    items.push({ label: `Status: ${valueLabel("review_status", status)}`, patch: { review: filters.review.filter((item) => item !== status) } });
  }
  if (filters.untagged) {
    const facet = SIDEBAR.find((item) => item.key === filters.untagged);
    items.push({ label: `Untagged ${facet?.label ?? filters.untagged}`, patch: { untagged: null } });
  }
  if (filters.company) items.push({ label: filters.company, patch: { company: "" } });
  for (const facet of SIDEBAR) {
    const mode = modeOf(filters, facet.key);
    for (const value of selected(filters, facet.key)) {
      const name = valueLabel(facet.key, value);
      const prefix = mode === "none" ? "Not " : mode === "all" ? "All · " : "";
      items.push({ label: `${prefix}${facet.label}: ${name}`, title: valueTitle(facet.key, value), patch: toggled(filters, facet.key, value) });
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
  plan = "pro",
}: {
  filters: Filters;
  result: QueryResult;
  focus: Ad | null;
  similarTo: Ad | null;
  serveMedia: boolean;
  plan?: Plan;
}) {
  const caps = capabilities(plan);
  const [hidden, pending] = [hiddenFields({ ...filters, ad: null }), await pendingCandidateCount()];
  const title = filters.brief ? "Brief" : filters.q ? `“${filters.q}”` : "All references";

  const platformOn = (value: string) => filters.platform.length === 1 && filters.platform[0] === value;
  return (
    <>
      <Hotkeys />
      <AppShell
        active="library"
        admin={caps.inbox}
        pending={caps.inbox ? pending : null}
        clerk={clerkConfigured()}
        crumb={<LibraryCrumb />}
        actions={
          <>
            {caps.inbox ? <Link href="/inbox" className="inline-flex h-8 items-center gap-1.5 rounded-full bg-[#f0f0f0] px-3 text-[13px] font-medium">Inbox</Link> : null}
            {caps.inbox ? <Link href="/ads/new" className="inline-flex h-8 items-center gap-1.5 rounded-full bg-[#0a0a0a] px-3 text-[13px] font-medium text-white">Add ad</Link> : null}
          </>
        }
      >
        <h1 className="sr-only">{title}</h1>
        <div className="sticky top-0 z-20 border-b border-[#f0f0f0] bg-white">
        <div className="flex flex-wrap items-center gap-2 px-5 py-3">
          <div className="inline-flex gap-0.5 rounded-[10px] bg-[#f0f0f0] p-[3px]">
            <Link href={href(filters, { platform: [], ad: null })} data-on={filters.platform.length === 0} className="inline-flex h-7 items-center rounded-[7px] px-3 text-[13px] font-medium text-[#525252] data-[on=true]:bg-white data-[on=true]:text-[#0a0a0a] data-[on=true]:shadow-[0_1px_3px_#0a0a0a14,0_0_0_1px_#0a0a0a0a]">All</Link>
            <Link href={href(filters, { platform: platformOn("LinkedIn") ? [] : ["LinkedIn"], ad: null })} data-on={platformOn("LinkedIn")} className="inline-flex h-7 items-center rounded-[7px] px-3 text-[13px] font-medium text-[#525252] data-[on=true]:bg-white data-[on=true]:text-[#0a0a0a] data-[on=true]:shadow-[0_1px_3px_#0a0a0a14,0_0_0_1px_#0a0a0a0a]">LinkedIn</Link>
            <Link href={href(filters, { platform: platformOn("Meta") ? [] : ["Meta"], ad: null })} data-on={platformOn("Meta")} className="inline-flex h-7 items-center rounded-[7px] px-3 text-[13px] font-medium text-[#525252] data-[on=true]:bg-white data-[on=true]:text-[#0a0a0a] data-[on=true]:shadow-[0_1px_3px_#0a0a0a14,0_0_0_1px_#0a0a0a0a]">Meta</Link>
          </div>
          {caps.filters ? (
            <>
              <span className="mx-1 h-5 w-px bg-[#ebebeb]" />
              {["archetype", "format", "industry_code", "hook_type", "platform", "color_tags"].map((key) => SIDEBAR.find((facet) => facet.key === key)).filter((facet): facet is (typeof SIDEBAR)[number] => Boolean(facet)).map((facet) => (
                <details key={facet.key} className="relative">
                  <summary className="flex h-8 cursor-pointer list-none items-center gap-1.5 rounded-lg bg-white px-2.5 text-[13px] font-medium shadow-[inset_0_0_0_1px_#e5e5e5,0_1px_2px_#0a0a0a0a]">{facet.label}<svg viewBox="0 0 24 24" className="size-3.5 text-[#737373]" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"><path d="M7 10l5 5 5-5" /></svg></summary>
                  <div className="absolute z-30 mt-2 max-h-[60vh] w-72 overflow-auto rounded-xl bg-white p-2 shadow-[0_8px_28px_#0a0a0a14,0_0_0_1px_#e5e5e5]">
                    <FacetSidebar filters={filters} result={result} keys={[facet.key]} />
                  </div>
                </details>
              ))}
            </>
          ) : null}
          <div className="flex-1" />
          {caps.filters ? (
            <details className="relative">
              <summary aria-label="Search" className="grid size-8 cursor-pointer list-none place-items-center rounded-lg bg-white shadow-[inset_0_0_0_1px_#e5e5e5,0_1px_2px_#0a0a0a0a]">
                <svg viewBox="0 0 24 24" className="size-4 text-[#737373]" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"><circle cx="11" cy="11" r="6.5" /><path d="M20 20l-4.2-4.2" /></svg>
              </summary>
              <div className="absolute right-0 z-30 mt-2 w-72 rounded-xl bg-white p-3 shadow-[0_8px_28px_#0a0a0a14,0_0_0_1px_#e5e5e5]">
                <SearchBox q={filters.q} hidden={hidden} />
                <div className="mt-3 flex flex-wrap gap-1">
                  {([
                    ["relevance", "Relevance"],
                    ["quality", "Quality"],
                    ["run_days", "Longest"],
                    ["newest", "Newest"],
                  ] as const).map(([value, label]) => (
                    <Link key={value} href={href(filters, { sort: value, ad: null })} data-on={filters.sort === value} className="rounded-full px-2.5 py-1 text-xs text-muted-foreground hover:bg-muted data-[on=true]:bg-primary data-[on=true]:text-primary-foreground">
                      {label}
                    </Link>
                  ))}
                </div>
              </div>
            </details>
          ) : null}
        </div>
          <div className="px-5">
          <ActiveFilterBar
            chips={chips(filters).map((chip) => ({
              key: chip.label,
              label: chip.label,
              title: chip.title,
              href: href(filters, { ...chip.patch, ad: null }),
            }))}
            clearHref="/"
          />
          </div>
        </div>
        <div className="px-5 pb-36">
          {similarTo ? (
            <div className="mb-3 rounded-xl bg-[#f5f5f5] px-3 py-2 text-sm">
              More like <b>{similarTo.company}</b> by {filters.axis}. Similarity only reorders what the filters already kept.{" "}
              <Link href={href(filters, { similar: null })} className="underline">Clear</Link>
            </div>
          ) : null}
          <ReferenceTray />
          <LibraryBrowser
            key={filterKey(filters)}
            filters={filters}
            initialAds={result.ads}
            total={result.total}
            serveMedia={serveMedia}
            focus={focus}
            allowSimilar={caps.similar}
            allowGenerate={caps.generate}
            canRemove={caps.inbox}
          />
        </div>
      </AppShell>
      <OnboardingGate />
      {caps.generate ? <GeneratePrompt /> : null}
    </>
  );
}

function FacetGlyph({ facet }: { facet: string }) {
  const Icon = FACET_ICON[facet];
  if (!Icon) return null;
  return <Icon className="size-4 shrink-0" strokeWidth={ICON_STROKE} />;
}

function FacetSidebar({ filters, result, keys }: { filters: Filters; result: QueryResult; keys?: string[] }) {
  const facets = keys ? SIDEBAR.filter((facet) => keys.includes(facet.key)) : SIDEBAR;
  return (
    <div className="px-2 py-3">
      {facets.map((facet) => {
        const options = valuesFor(facet.key);
        const counts = result.counts[facet.key] ?? [];
        const chosen = selected(filters, facet.key);
        const mode = modeOf(filters, facet.key);
        const modes = facet.multi ? ["any", "all", "none"] : ["any", "none"];
        const rows = options.map((option) => ({
          code: option.code,
          label: option.label,
          title: option.title,
          count: countOf(counts, option.code),
          href: href(filters, { ...toggled(filters, facet.key, option.code), ad: null }),
          selected: chosen.includes(option.code),
        }));
        return (
          <details id={`filter-${facet.key}`} key={facet.key} open={facet.open || chosen.length > 0} className="border-t border-border py-1">
            <summary className="flex cursor-pointer list-none items-center gap-2 px-2 py-2 text-sm font-medium">
              <FacetGlyph facet={facet.key} />
              <span>{facet.label}</span>
              {chosen.length ? <span className="ml-auto font-mono text-[11px] text-muted-foreground">{chosen.length}</span> : null}
            </summary>
            {chosen.length ? (
              <Link href={href(clearFacet(filters, facet.key), { ad: null })} className="mb-1 inline-flex px-2 text-xs text-muted-foreground underline">
                Reset
              </Link>
            ) : null}
            {facet.multi ? (
              <div className="flex gap-1 px-2 pb-1">
                {modes.map((item) => (
                  <Link key={item} href={href(filters, { ...withMode(facet.key, item), ad: null })} data-on={mode === item} className="rounded-full px-2 py-0.5 text-xs text-muted-foreground data-[on=true]:bg-primary data-[on=true]:text-primary-foreground">
                    {item === "any" ? "Any" : item === "all" ? "All" : "None"}
                  </Link>
                ))}
              </div>
            ) : null}
            <FacetValueList
              facet={facet.key}
              rows={rows}
              untagged={{
                href: href(clearFacet(filters, facet.key), { untagged: filters.untagged === facet.key ? null : facet.key, ad: null }),
                count: result.untagged[facet.key] ?? 0,
                selected: filters.untagged === facet.key,
              }}
            />
          </details>
        );
      })}
    </div>
  );
}

export function Detail({ ad, filters, serveMedia }: { ad: Ad; filters: Filters; serveMedia: boolean }) {
  const chip = (facet: string, code: string) => ({ text: valueLabel(facet, code), title: valueTitle(facet, code) });
  const groups: [string, { text: string; title: string }[]][] = [
    ["Archetype", [
      ad.archetypeNo ? { text: archetypeLabel(ad.archetypeNo), title: ARCHETYPE_FULL[ad.archetypeNo] ?? "" } : null,
      ad.secondaryArchetype ? { text: archetypeLabel(ad.secondaryArchetype), title: ARCHETYPE_FULL[ad.secondaryArchetype] ?? "" } : null,
    ].filter((item): item is { text: string; title: string } => Boolean(item))],
    ["Hook", [ad.hookType, ad.hookType2].filter((value): value is string => Boolean(value)).map((value) => chip("hook_type", value))],
    ["Offer", ad.offerType ? [chip("offer_type", ad.offerType)] : []],
    ["Persona", ad.personaTags.map((value) => chip("persona_tags", value))],
    ["Proof", ad.proofTags.map((value) => chip("proof_tags", value))],
    ["Layout", ad.layout ? [chip("layout", ad.layout)] : []],
    ["Visual", ad.visualTags.map((value) => chip("visual_tags", value))],
    ["Background", ad.backgroundStyle ? [chip("background_style", ad.backgroundStyle)] : []],
    ["Colour", ad.colorTags.map((value) => chip("color_tags", value))],
    ["Type", ad.typographyStyle ? [chip("typography_style", ad.typographyStyle)] : []],
    ["Tone", ad.toneTags.map((value) => chip("tone_tags", value))],
    ["CTA", [ad.ctaType ? chip("cta_type", ad.ctaType) : null, ad.cta ? { text: ad.cta, title: ad.cta } : null].filter((item): item is { text: string; title: string } => Boolean(item))],
    ["Industry", [ad.industryCode ? chip("industry_code", ad.industryCode) : (ad.industry ? { text: ad.industry, title: ad.industry } : null)].filter((item): item is { text: string; title: string } => Boolean(item))],
  ];
  return (
    <div className="xl:max-h-[calc(100vh-3.5rem)] xl:overflow-auto">
      <Creative ad={ad} serveMedia={serveMedia} />
      <div className="px-4 py-4">
        <p className="text-[11px] tracking-widest text-muted-foreground uppercase">{ad.company} · <span title={valueTitle("platform", ad.platform)}>{valueLabel("platform", ad.platform)}</span> · <span title={valueTitle("format", ad.format)}>{valueLabel("format", ad.format)}</span></p>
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
            <span title={valueTitle("review_status", ad.reviewStatus)}>{valueLabel("review_status", ad.reviewStatus)}</span>
            {ad.qualityScore ? ` · quality ${ad.qualityScore}/5` : ""}
            {ad.runDays != null ? ` · running ${ad.runDays} days` : ""}
            {ad.storageKey ? ` · ${ad.storageKey}` : ""}
          </p>
        </div>
        {groups.filter(([, values]) => values.length).map(([label, values]) => (
          <div key={label} className="mt-4">
            <h3 className="mb-1 text-[11px] font-semibold tracking-widest text-muted-foreground uppercase">{label}</h3>
            <div className="flex flex-wrap gap-1.5">{values.map((value) => <Badge key={value.text} variant="secondary" title={value.title}>{value.text}</Badge>)}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
