import { cookies } from "next/headers";
import Link from "next/link";
import { AppShell, Crumb, GeneratedCrumb, LibraryCrumb } from "@/components/app-shell";
import { Creative } from "@/components/creative";
import { OnboardingGate } from "@/components/onboarding-gate";
import { LibraryBrowser } from "@/components/library-browser";
import { Hotkeys } from "@/components/hotkeys";
import { ReferenceButton, ReferenceTray } from "@/components/references";
import { FacetAccordion, type FacetGroup } from "@/components/facet-values";
import { Badge } from "@/components/primitives";
import { clerkConfigured } from "@/lib/auth";
import { pendingCandidateCount } from "@/lib/inbox";
import { ActiveFilterBar } from "@/components/active-filters";
import { ClearSimilar, LibraryQuery, LiveLibrary, LivePinned } from "@/components/library-query";
import { clearFacet, defaultFilters, filterKey, hiddenFields, href, toggleString } from "@/lib/filters";
import { BrandStrip, type StripBrand } from "@/components/brand-strip";
import { libraryBrands, topBrands } from "@/lib/brands";
import { queryLibrary } from "@/lib/store";
import { Button } from "@wideset/react";
import { ClassificationEditor } from "@/components/classification-editor";
import type { AccountProfile } from "@/components/account-menu";
import { FilterColumn, FilterPanelProvider } from "@/components/filter-panel";
import { FILTER_PANEL_COOKIE, filterPanelOpen } from "@/lib/filter-panel-state";
import { LibraryFilterHeader, LibrarySearchBar, LibrarySort } from "@/components/library-filter-header";
import { archetypeLabel, ARCHETYPE_FULL, facetOf, FORMATS, taxonomy, valueLabel, valueTitle } from "@/lib/taxonomy";
import type { Ad, FacetCount, Filters, QueryResult } from "@/lib/types";
import { capabilities, type Plan } from "@/lib/plan";

const SIDEBAR: { key: string; label: string; open: boolean; multi: boolean }[] = [
  { key: "industry_code", label: "Industry", open: true, multi: false },
  { key: "advertiser_stage", label: "Stage", open: true, multi: false },
  { key: "archetype", label: "Archetype", open: true, multi: false },
  { key: "hook_type", label: "Hook", open: true, multi: false },
  { key: "platform", label: "Platform", open: true, multi: false },
  { key: "format", label: "Format", open: true, multi: false },
  { key: "color_tags", label: "Colour", open: true, multi: true },
];

function valuesFor(key: string): { code: string; label: string; title: string }[] {
  if (key === "archetype") return taxonomy.archetypes.map((item) => ({ code: String(item.no), label: archetypeLabel(item.no), title: ARCHETYPE_FULL[item.no] ?? archetypeLabel(item.no) }));
  if (key === "format") return FORMATS.map((format) => ({ code: format, label: valueLabel("format", format), title: valueTitle("format", format) }));
  // "Unknown" is a tag an editor can give, not something to filter by.
  const values = (facetOf(key)?.values ?? []).filter((value) => !(key === "advertiser_stage" && value.code === "unknown"));
  return values.map((value) => ({ code: value.code, label: valueLabel(key, value.code), title: valueTitle(key, value.code) }));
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
  profile,
  catalog = null,
  pendingCount,
  path = "/",
  active = "library",
  onlySaved = false,
}: {
  filters: Filters;
  result: QueryResult;
  focus: Ad | null;
  similarTo: Ad | null;
  serveMedia: boolean;
  plan?: Plan;
  profile?: AccountProfile | null;
  catalog?: Ad[] | null;
  pendingCount?: number | null;
  path?: string;
  active?: "library" | "saved" | "generated";
  onlySaved?: boolean;
}) {
  const caps = capabilities(plan);
  const hidden = hiddenFields({ ...filters, ad: null });
  const pending = pendingCount !== undefined ? pendingCount : caps.inbox ? await pendingCandidateCount() : null;
  const title = filters.brief ? "Brief" : filters.q ? `“${filters.q}”` : "All references";

  // Nothing is saved yet, so there is nothing to sort, search or filter.
  const tools = caps.filters && active !== "generated" && !(onlySaved && catalog?.length === 0);
  // The library itself opens with its best-stocked brands; Bookmarks and Generated are the person's own shelves.
  const strip: StripBrand[] = tools && active === "library"
    ? topBrands(libraryBrands((await queryLibrary(defaultFilters(), { all: true, counts: false })).ads, 0), 30).map((brand) => ({
        name: brand.name,
        count: brand.count,
        href: href(filters, { company: brand.name, ad: null }, path),
      }))
    : [];
  const platform = filters.platform.length === 1 && (filters.platform[0] === "LinkedIn" || filters.platform[0] === "Meta") ? filters.platform[0] : "all";
  const shell = (
      <AppShell
        active={active}
        admin={caps.inbox}
        pending={caps.inbox ? pending : null}
        clerk={clerkConfigured()}
        crumb={active === "saved" ? <Crumb items={["Bookmarks"]} /> : active === "generated" ? <GeneratedCrumb /> : <LibraryCrumb />}
        scroll={!caps.filters}
        profile={profile}
        actions={tools ? (
          <LibrarySort
            value={filters.sort}
            hrefs={{
              relevance: href(filters, { sort: "relevance", ad: null }, path),
              quality: href(filters, { sort: "quality", ad: null }, path),
              run_days: href(filters, { sort: "run_days", ad: null }, path),
              newest: href(filters, { sort: "newest", ad: null }, path),
            }}
          />
        ) : null}
      >
        <h1 className="sr-only">{title}</h1>
        <div className={caps.filters ? "flex min-h-0 min-w-0 flex-1" : "flex min-h-full flex-1 flex-col px-ws-9 pt-ws-9 pb-ws-14"}>
          {tools ? (
            <FilterColumn>
              <LibraryFilterHeader
                platform={platform}
                platformHrefs={{
                  all: href(filters, { platform: [], ad: null }, path),
                  LinkedIn: href(filters, { platform: ["LinkedIn"], ad: null }, path),
                  Meta: href(filters, { platform: ["Meta"], ad: null }, path),
                }}
              />
              <FacetSidebar filters={filters} result={result} path={path} keys={["industry_code", "advertiser_stage", "archetype", "hook_type", "format", "color_tags"]} />
            </FilterColumn>
          ) : null}
          <div className={caps.filters ? "flex min-h-0 min-w-0 flex-1 flex-col overflow-auto px-ws-9 pt-ws-9 pb-ws-14" : "flex min-h-full flex-1 flex-col"}>
          {strip.length ? <BrandStrip brands={strip} company={filters.company} clearHref={href(filters, { company: "", ad: null }, path)} /> : null}
          {tools ? <div className="mb-ws-9"><LibrarySearchBar q={filters.q} hidden={hidden} /></div> : null}
          {active === "generated" ? null : caps.filters ? <LivePinned /> : (
            <ActiveFilterBar
              chips={chips(filters).map((chip) => ({
                key: chip.label,
                label: chip.label,
                title: chip.title,
                href: href(filters, { ...chip.patch, ad: null }, path),
              }))}
              clearHref="/"
            />
          )}
          {similarTo ? (
            <div className="typography-body-sm bg-ws-static-container mb-ws-6 rounded-ws-container-md px-ws-6 py-ws-4">
              More like <b>{similarTo.company}</b> by {filters.axis}. Similarity only reorders what the filters already kept.{" "}
              {caps.filters ? <ClearSimilar /> : <Link href={href(filters, { similar: null }, path)} className="underline">Clear</Link>}
            </div>
          ) : null}
          <ReferenceTray />
          {caps.filters ? (
            <LiveLibrary
              serveMedia={serveMedia}
              focus={focus}
              allowSimilar={caps.similar}
              allowGenerate={caps.generate}
              canRemove={caps.inbox}
              path={path}
              onlySaved={onlySaved}
              onlyGenerated={active === "generated"}
            />
          ) : (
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
              path={path}
              onlySaved={onlySaved}
              onlyGenerated={active === "generated"}
            />
          )}
          </div>
        </div>
      </AppShell>
  );
  return (
    <>
      <Hotkeys />
      {caps.filters ? (
        <LibraryQuery initialFilters={filters} initialResult={result} catalog={catalog} path={path}>
          <FilterPanelProvider initialOpen={filterPanelOpen((await cookies()).get(FILTER_PANEL_COOKIE)?.value)}>{shell}</FilterPanelProvider>
        </LibraryQuery>
      ) : shell}
      <OnboardingGate />
    </>
  );
}

function FacetSidebar({ filters, result, keys, path = "/" }: { filters: Filters; result: QueryResult; keys?: string[]; path?: string }) {
  const facets = keys ? SIDEBAR.filter((facet) => keys.includes(facet.key)) : SIDEBAR;
  const groups: FacetGroup[] = facets.map((facet) => {
    const options = valuesFor(facet.key);
    const counts = result.counts[facet.key] ?? [];
    const chosen = selected(filters, facet.key);
    const untagged = filters.untagged === facet.key;
    return {
      key: facet.key,
      label: facet.label,
      selectedCount: chosen.length + (untagged ? 1 : 0),
      clearHref: href(clearFacet(filters, facet.key), { ad: null }, path),
      rows: options.map((option) => ({
        code: option.code,
        label: option.label,
        title: option.title,
        count: countOf(counts, option.code),
        href: href(filters, { ...toggled(filters, facet.key, option.code), ad: null }, path),
        selected: chosen.includes(option.code),
      })),
      untagged: {
        href: href(clearFacet(filters, facet.key), { untagged: untagged ? null : facet.key, ad: null }, path),
        count: result.untagged[facet.key] ?? 0,
        selected: untagged,
      },
    };
  });
  return <FacetAccordion groups={groups} />;
}

export function Detail({ ad, filters, serveMedia, canEdit = false, path = "/" }: { ad: Ad; filters: Filters; serveMedia: boolean; canEdit?: boolean; path?: string }) {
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
          <Button asChild preset="ghost" variant="secondary" size="xs"><Link data-close-detail href={href(filters, { ad: null, page: filters.page }, path)}>Close</Link></Button>
          {canEdit ? <Button asChild preset="border" variant="secondary" size="xs"><Link href={`/ads/${ad.id}/edit`}>Edit all fields</Link></Button> : null}
          <Button asChild size="xs"><Link href={href(filters, { similar: ad.id, axis: "structure", ad: null, brief: false }, path)}>Structure</Link></Button>
          <Button asChild size="xs"><Link href={href(filters, { similar: ad.id, axis: "visual", ad: null, brief: false }, path)}>Visual</Link></Button>
          <Button asChild size="xs"><Link href={href(filters, { similar: ad.id, axis: "text", ad: null, brief: false }, path)}>Text</Link></Button>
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
        {canEdit ? <ClassificationEditor ad={ad} /> : null}
      </div>
    </div>
  );
}
