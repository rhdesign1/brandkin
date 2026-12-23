"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Add01Icon, Clock01Icon, FilterIcon, SquareLock02Icon, PlayCircleIcon, RepeatIcon, Settings02Icon } from "@hugeicons/core-free-icons";
import { Accordion, Button, Checkbox, ListItem, SegmentedControl, Tabs, TextInput } from "@wideset/react";
import { AppShell, Crumb } from "@/components/app-shell";
import { BrandMark } from "@/components/brand-mark";
import { EmptyState } from "@/components/empty-state";
import { FilterColumn, useFilterPanel } from "@/components/filter-panel";
import { FACET_ICON, FILTER_TRIGGER, FilterChevron, FORMAT_ICON, SearchIcon } from "@/components/filter-column-icons";
import { remix as remixAd } from "@/lib/ask/runs";
import { hi } from "@/components/hugeicon";
import { storedKit } from "@/lib/generate/stored-kit";
import { CompetitorPanel } from "@/components/radar/competitor-panel";
import { RadarDetail } from "@/components/radar/radar-detail";
import { companyKey, radarImage, runLabel } from "@/lib/radar/display";
import { RADAR_FORMATS, type RadarAd, type RadarCompetitor, type RadarFormat, type RadarStructure, type RadarSuggestion } from "@/lib/radar/types";
import { winnerScores } from "@/lib/radar/winners";
import type { Plan } from "@/lib/plan";
import { onOpenAd } from "@/lib/open-ad";


const RemixIcon = hi(RepeatIcon);
const ManageIcon = hi(Settings02Icon);
const LockedIcon = hi(SquareLock02Icon);
const AddIcon = hi(Add01Icon);
const RunIcon = hi(Clock01Icon);
const PlayIcon = hi(PlayCircleIcon);
const FiltersIcon = hi(FilterIcon);

const POLL_MS = 8000;
const IMPORT_KEY = "brandkin.radar.imported";
const RECENT_DAYS = 14;
const numberFormat = new Intl.NumberFormat("en");

const RUN_FILTERS = [
  { id: "running", label: "Running now" },
  { id: "new", label: `New in the last ${RECENT_DAYS} days` },
  { id: "30", label: "Running 30+ days" },
  { id: "90", label: "Running 90+ days" },
] as const;
type RunFilter = (typeof RUN_FILTERS)[number]["id"];

const FORMAT_ICON_OF: Record<RadarFormat, string> = {
  single_image: "single image",
  video: "video",
  carousel: "carousel",
  document: "document",
  text: "text",
  other: "other",
};

function daysAgo(date: string | null, now: number): number | null {
  if (!date) return null;
  const time = Date.parse(`${date}T00:00:00Z`);
  return Number.isFinite(time) ? Math.floor((now - time) / 86_400_000) : null;
}

function matches(ad: RadarAd, query: string): boolean {
  if (!query) return true;
  const text = `${ad.company} ${ad.headline ?? ""} ${ad.introText ?? ""} ${ad.cta ?? ""}`.toLowerCase();
  return query.toLowerCase().split(/\s+/).filter(Boolean).every((word) => text.includes(word));
}

function passesRun(ad: RadarAd, run: Set<RunFilter>, now: number): boolean {
  if (run.has("running") && ad.isActive === false) return false;
  if (run.has("new")) {
    const age = daysAgo(ad.firstSeen, now);
    if (age == null || age > RECENT_DAYS) return false;
  }
  if (run.has("90") && (ad.runDays ?? 0) < 90) return false;
  if (run.has("30") && (ad.runDays ?? 0) < 30) return false;
  return true;
}

export function RadarView({
  plan,
  limit,
  competitors: initialCompetitors,
  ads,
  suggestions: initialSuggestions,
  fromKit,
  hasKit,
  ready,
  reading,
  allowGenerate,
  admin,
  pending,
  clerk,
  initialOpen = null,
}: {
  plan: Plan;
  limit: number;
  competitors: RadarCompetitor[];
  ads: RadarAd[];
  suggestions: RadarSuggestion[];
  /** Competitors confirmed in onboarding that the radar does not watch yet. */
  fromKit: { name: string; domain: string | null }[];
  hasKit: boolean;
  ready: boolean;
  reading: boolean;
  allowGenerate: boolean;
  admin: boolean;
  pending: number | null;
  clerk: boolean;
  /** An ad to open on arrival, from a generated card's "Based on" link. */
  initialOpen?: string | null;
}) {
  const router = useRouter();
  const panel = useFilterPanel();
  const [competitors, setCompetitors] = useState(initialCompetitors);
  const [suggestions, setSuggestions] = useState(initialSuggestions);
  const [tab, setTab] = useState("all");
  const [query, setQuery] = useState("");
  const [formats, setFormats] = useState<Set<RadarFormat>>(new Set());
  const [platform, setPlatform] = useState<"all" | "linkedin" | "meta">("all");
  const [run, setRun] = useState<Set<RunFilter>>(new Set());
  const [sort, setSort] = useState<"newest" | "working" | "longest">("newest");
  const [openId, setOpenId] = useState<string | null>(initialOpen);
  const [managing, setManaging] = useState(false);
  const [remixing, setRemixing] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [now] = useState(() => Date.now());
  const [importing, setImporting] = useState(false);
  const imported = useRef(false);

  useEffect(() => setCompetitors(initialCompetitors), [initialCompetitors]);
  useEffect(() => setSuggestions(initialSuggestions), [initialSuggestions]);
  useEffect(() => {
    if (tab !== "all" && !competitors.some((item) => item.id === tab)) setTab("all");
  }, [competitors, tab]);

  const updateCompetitors = useCallback((next: RadarCompetitor[]) => {
    setCompetitors(next);
    const watched = new Set(next.map((item) => companyKey(item.name)));
    setSuggestions((current) => current.filter((item) => !watched.has(companyKey(item.name))));
    router.refresh();
  }, [router]);

  // Someone who confirmed competitors in onboarding before the radar existed (or whose kit lives only in
  // this browser) watches nothing yet: take them over once, so the radar starts reading their ads.
  useEffect(() => {
    if (!ready || imported.current) return;
    imported.current = true;
    // Once per browser: a competitor the person later stops watching stays unwatched.
    try {
      if (localStorage.getItem(IMPORT_KEY)) return;
      localStorage.setItem(IMPORT_KEY, new Date().toISOString());
    } catch {
      return;
    }
    const watchedKeys = new Set(initialCompetitors.map((item) => companyKey(item.name)));
    const local = (storedKit()?.business.competitors ?? [])
      .filter((item) => item.state === "confirmed" && item.name.trim())
      .map((item) => ({ name: item.name.trim(), domain: item.domain?.trim() || null }));
    const seen = new Set<string>();
    const companies = [...fromKit, ...local].filter((item) => {
      const key = companyKey(item.name);
      if (!key || seen.has(key) || watchedKeys.has(key)) return false;
      seen.add(key);
      return true;
    });
    if (!companies.length) return;
    setImporting(true);
    void fetch("/api/radar/competitors/import", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ companies }),
    })
      .then(async (response) => {
        const data = (await response.json().catch(() => ({}))) as { competitors?: RadarCompetitor[] };
        if (response.ok && data.competitors?.length) updateCompetitors(data.competitors);
      })
      .catch(() => undefined)
      .finally(() => setImporting(false));
  }, [ready, initialCompetitors, fromKit, updateCompetitors]);

  // While a competitor's ads are being read, ask the server to collect finished runs, then show what arrived.
  const syncing = competitors.some((item) => item.syncStatus === "syncing");
  useEffect(() => {
    if (!syncing || !reading) return;
    let stopped = false;
    const timer = window.setInterval(async () => {
      const response = await fetch("/api/radar/sync", { cache: "no-store" }).catch(() => null);
      if (!response?.ok || stopped) return;
      const data = (await response.json().catch(() => null)) as { stored?: number; competitors?: RadarCompetitor[] } | null;
      if (data?.competitors) setCompetitors(data.competitors);
      if (data?.stored) router.refresh();
    }, POLL_MS);
    return () => {
      stopped = true;
      window.clearInterval(timer);
    };
  }, [syncing, reading, router]);


  const watchedIds = useMemo(() => new Set(competitors.map((item) => item.id)), [competitors]);
  const scoped = useMemo(() => ads.filter((ad) => watchedIds.has(ad.competitorId) && (tab === "all" || ad.competitorId === tab)), [ads, watchedIds, tab]);
  const searched = useMemo(
    () => scoped.filter((ad) => (platform === "all" || ad.platform === platform) && matches(ad, query.trim())),
    [scoped, query, platform],
  );
  const shown = useMemo(() => {
    const kept = searched.filter((ad) => (!formats.size || formats.has(ad.format)) && passesRun(ad, run, now));
    if (sort === "longest") return [...kept].sort((a, b) => (b.runDays ?? -1) - (a.runDays ?? -1));
    if (sort === "working") {
      // How long it runs, whether it still runs, its reach and how many variants the competitor made of it.
      const scores = winnerScores(kept, now);
      return [...kept].sort((a, b) => (scores.get(b.id)?.score ?? -1) - (scores.get(a.id)?.score ?? -1));
    }
    return kept;
  }, [searched, formats, run, sort, now]);

  const formatCounts = useMemo(() => {
    const counts = new Map<RadarFormat, number>();
    for (const ad of searched) if (passesRun(ad, run, now)) counts.set(ad.format, (counts.get(ad.format) ?? 0) + 1);
    return counts;
  }, [searched, run, now]);
  const runCounts = useMemo(() => {
    const counts = new Map<RunFilter, number>();
    const kept = searched.filter((ad) => !formats.size || formats.has(ad.format));
    for (const item of RUN_FILTERS) counts.set(item.id, kept.filter((ad) => passesRun(ad, new Set([item.id]), now)).length);
    return counts;
  }, [searched, formats, now]);
  const hasRunData = scoped.some((ad) => ad.runDays != null || ad.isActive != null || ad.firstSeen);
  const filtered = formats.size + run.size + (platform === "all" ? 0 : 1);

  // A link from Ask Adkin: the ad opens in place, past any filter that hides it.
  useEffect(() => onOpenAd((id) => {
    const ad = id.startsWith("radar-") ? ads.find((item) => item.id === id.slice(6)) : undefined;
    if (!ad) return false;
    if (!shown.includes(ad)) {
      setTab("all");
      setQuery("");
      setFormats(new Set());
      setPlatform("all");
      setRun(new Set());
    }
    setOpenId(ad.id);
    return true;
  }), [ads, shown]);

  const openIndex = openId ? shown.findIndex((ad) => ad.id === openId) : -1;
  const openAd = openIndex >= 0 ? shown[openIndex] : null;

  const remix = useCallback(async (ad: RadarAd): Promise<boolean> => {
    if (!allowGenerate) return false;
    setRemixing(ad.id);
    setNotice(null);
    try {
      const response = await fetch(`/api/radar/ads/${encodeURIComponent(ad.id)}/structure`, { method: "POST" });
      const data = (await response.json().catch(() => ({}))) as { structure?: RadarStructure; error?: string };
      if (!response.ok || !data.structure) {
        setNotice(data.error || "Could not read this ad's structure. Try again.");
        return false;
      }
      // Only the structure goes to the generator. The picture stays in the chat as a reminder of which ad it was.
      remixAd({
        id: `radar-${ad.id}`,
        company: ad.company,
        storageKey: ad.storageKey,
        thumb: radarImage(ad) ?? undefined,
        archetypeNo: data.structure.archetypeNo,
        hookType: data.structure.hookType,
        layout: data.structure.layout,
        visualElements: null,
        visualDescription: data.structure.visualDescription,
      });
      return true;
    } finally {
      setRemixing(null);
    }
  }, [allowGenerate]);

  const atLimit = competitors.length >= limit;
  const total = ads.filter((ad) => watchedIds.has(ad.competitorId)).length;
  const countOf = (id: string) => ads.filter((ad) => ad.competitorId === id).length;
  const active = competitors.find((item) => item.id === tab) ?? null;
  // Status for the open tab, told in the empty state in the middle of the page.
  const inTab = active ? [active] : competitors;
  const readingNow = inTab.some((item) => item.syncStatus === "syncing");
  const failedNow = inTab.length > 0 && inTab.every((item) => item.syncStatus === "error");

  return (
    <>
      <AppShell
        active="radar"
        admin={admin}
        pending={pending}
        clerk={clerk}
        scroll={false}
        crumb={<Crumb items={active ? [{ label: "Competition Radar", onClick: () => setTab("all") }, active.name] : ["Competition Radar"]} />}
        actions={
          <>
            {ready && competitors.length ? (
              <SegmentedControl aria-label="Sort" size="sm" value={sort} onValueChange={(value) => setSort(value === "longest" || value === "working" ? value : "newest")}>
                <SegmentedControl.Item value="newest">Newest</SegmentedControl.Item>
                <SegmentedControl.Item value="working">Working</SegmentedControl.Item>
                <SegmentedControl.Item value="longest">Longest running</SegmentedControl.Item>
              </SegmentedControl>
            ) : null}
            {ready && competitors.length ? null : (
              <Button type="button" size="sm" preset="border" variant="secondary" onClick={() => setManaging(true)}>
                <Button.Icon icon={ManageIcon} />
                {`Competitors ${competitors.length}/${limit}`}
              </Button>
            )}
          </>
        }
      >
        <h1 className="sr-only">Competition Radar</h1>
        <div className="flex min-h-0 min-w-0 flex-1">
          {ready && competitors.length ? <FilterColumn>
            <RadarFilters
              platform={platform}
              onPlatform={setPlatform}
              formats={formats}
              formatCounts={formatCounts}
              onFormat={(format) => setFormats((current) => toggle(current, format))}
              run={run}
              runCounts={runCounts}
              showRun={hasRunData}
              onRun={(id) => setRun((current) => toggle(current, id))}
              onClear={filtered ? () => { setFormats(new Set()); setRun(new Set()); setPlatform("all"); } : undefined}
            />
          </FilterColumn> : null}
          <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-ws-9 overflow-auto px-ws-9 pt-ws-9 pb-ws-14">
            {!ready ? (
              <EmptyState
                title="The radar is not set up yet"
                art="setup"
                description="Its tables are missing from the database. Run the radar migration, then reload this page."
              />
            ) : competitors.length === 0 && importing ? (
              <EmptyState
                title="Adding your competitors"
                art="adding"
                description="Taking the competitors you confirmed in onboarding. Adkin starts reading their LinkedIn and Meta ads now."
              />
            ) : competitors.length === 0 ? (
              <FirstRun
                suggestions={suggestions}
                hasKit={hasKit}
                limit={limit}
                onManage={() => setManaging(true)}
              />
            ) : (
              <>
                <div className="flex items-center gap-ws-5">
                  <div className="min-w-0 flex-1" role="search">
                    <TextInput>
                      <TextInput.Prefix inner>
                        <TextInput.Icon icon={SearchIcon} />
                      </TextInput.Prefix>
                      <TextInput.Input
                        type="search"
                        value={query}
                        placeholder="Search competitors' headlines and copy"
                        aria-label="Search competitor ads"
                        onChange={(event: ChangeEvent<HTMLInputElement>) => setQuery(event.target.value)}
                      />
                      <TextInput.Suffix inner>
                        <TextInput.ClearButton onClick={() => setQuery("")} />
                      </TextInput.Suffix>
                    </TextInput>
                  </div>
                  {panel ? (
                    <Button
                      type="button"
                      size="md"
                      preset={panel.open ? "filled" : "border"}
                      variant="secondary"
                      aria-expanded={panel.open}
                      aria-controls="library-filters"
                      onClick={panel.toggle}
                    >
                      <Button.Icon icon={FiltersIcon} />
                      {filtered ? `Filters ${filtered}` : "Filters"}
                    </Button>
                  ) : null}
                </div>

                <div className="flex items-end gap-ws-5 border-b border-ws-static-subtle">
                  <Tabs type="regular" size="sm" value={tab} onValueChange={setTab} className="min-w-0 flex-1">
                    <Tabs.List className="scroll-hide max-w-full overflow-x-auto border-b-0" aria-label="Competitors">
                      <Tabs.Item value="all">
                        <Tabs.Label>All</Tabs.Label>
                        <Tabs.Count>{numberFormat.format(total)}</Tabs.Count>
                      </Tabs.Item>
                      {competitors.map((item) => (
                        <Tabs.Item key={item.id} value={item.id} className="gap-ws-4">
                          <BrandMark size="round" company={item.domain || item.name} />
                          <Tabs.Label>{item.name}</Tabs.Label>
                          {item.syncStatus === "syncing" ? (
                            <Tabs.Count className="animate-pulse">…</Tabs.Count>
                          ) : (
                            <Tabs.Count>{numberFormat.format(countOf(item.id))}</Tabs.Count>
                          )}
                        </Tabs.Item>
                      ))}
                    </Tabs.List>
                  </Tabs>
                  <Button type="button" size="sm" preset="ghost" variant="secondary" className="mb-ws-3 shrink-0 text-ws-static-subtle" onClick={() => setManaging(true)}>
                    <Button.Icon icon={ManageIcon} />
                    {`Competitors ${competitors.length}/${limit}`}
                  </Button>
                  {atLimit && plan === "trial" ? (
                    <Button asChild size="sm" preset="ghost" variant="secondary" className="mb-ws-3 shrink-0">
                      <Link href="/account">
                        <Button.Icon icon={LockedIcon} />
                        Watch more on Pro
                      </Link>
                    </Button>
                  ) : null}
                </div>

                {notice ? <p role="status" className="typography-body-sm text-ws-static-subtle">{notice}</p> : null}

                {shown.length ? (
                  <ul className="grid grid-cols-[repeat(auto-fill,minmax(14rem,1fr))] gap-x-ws-9 gap-y-ws-12" aria-label="Competitor ads">
                    {shown.map((ad) => (
                      <RadarCard
                        key={ad.id}
                        ad={ad}
                        allowGenerate={allowGenerate}
                        remixing={remixing === ad.id}
                        onOpen={() => setOpenId(ad.id)}
                        onRemix={() => void remix(ad)}
                      />
                    ))}
                  </ul>
                ) : (
                  <EmptyState
                    art={scoped.length ? "filtered" : readingNow ? "reading" : failedNow ? "failed" : reading ? "quiet" : "setup"}
                    title={scoped.length ? "No ads match" : readingNow ? "Reading their ads" : failedNow ? "Could not read their ads" : "No ads running"}
                    description={
                      scoped.length
                        ? "Clear the search or a filter to see more."
                        : readingNow
                          ? `Adkin is reading ${active ? active.name : "your competitors"} from the LinkedIn and Meta ad libraries. Ads appear here in a few minutes.`
                          : failedNow
                            ? `Adkin could not read ${active ? active.name : "these companies"} from the LinkedIn and Meta ad libraries. Refresh ${active ? "it" : "them"} in Competitors.`
                            : reading
                            ? active
                              ? `${active.name} shows no LinkedIn or Meta ads right now. If it advertises under another page name, add that page in Competitors.`
                              : "These companies show no LinkedIn or Meta ads right now. If one advertises under another page name, add that page in Competitors."
                            : "Reading ads is not switched on yet."
                    }
                    action={scoped.length && (query || filtered) ? (
                      <Button type="button" size="sm" preset="border" variant="secondary" onClick={() => { setQuery(""); setFormats(new Set()); setRun(new Set()); setPlatform("all"); }}>
                        Clear search and filters
                      </Button>
                    ) : !scoped.length && !readingNow && reading ? (
                      <Button type="button" size="sm" preset="border" variant="secondary" onClick={() => setManaging(true)}>Open Competitors</Button>
                    ) : undefined}
                  />
                )}
              </>
            )}
          </div>
        </div>
      </AppShell>

      <RadarDetail
        ad={openAd}
        index={openIndex}
        count={shown.length}
        allowGenerate={allowGenerate}
        remixing={openAd ? remixing === openAd.id : false}
        onClose={() => setOpenId(null)}
        onStep={(delta) => {
          const next = shown[openIndex + delta];
          if (next) setOpenId(next.id);
        }}
        onRemix={async (ad) => {
          if (await remix(ad)) setOpenId(null);
        }}
      />

      <CompetitorPanel
        open={managing}
        onOpenChange={setManaging}
        plan={plan}
        limit={limit}
        competitors={competitors}
        suggestions={suggestions}
        hasKit={hasKit}
        reading={reading}
        onCompetitors={updateCompetitors}
        onSuggestions={(next) => {
          const watched = new Set(competitors.map((item) => companyKey(item.name)));
          setSuggestions(next.filter((item) => !watched.has(companyKey(item.name))));
        }}
      />
    </>
  );
}

function toggle<T>(set: Set<T>, value: T): Set<T> {
  const next = new Set(set);
  if (next.has(value)) next.delete(value);
  else next.add(value);
  return next;
}

function RadarFilters({
  platform,
  onPlatform,
  formats,
  formatCounts,
  onFormat,
  run,
  runCounts,
  showRun,
  onRun,
  onClear,
}: {
  platform: "all" | "linkedin" | "meta";
  onPlatform: (platform: "all" | "linkedin" | "meta") => void;
  formats: Set<RadarFormat>;
  formatCounts: Map<RadarFormat, number>;
  onFormat: (format: RadarFormat) => void;
  run: Set<RunFilter>;
  runCounts: Map<RunFilter, number>;
  showRun: boolean;
  onRun: (id: RunFilter) => void;
  onClear?: () => void;
}) {
  // Only formats the radar holds, so every box can change the grid.
  const present = RADAR_FORMATS.filter((item) => (formatCounts.get(item.id) ?? 0) > 0 || formats.has(item.id));
  const FormatIcon = FACET_ICON.format;
  return (
    <div className="flex flex-col gap-ws-5">
      <SegmentedControl
        aria-label="Platform"
        size="sm"
        variant="fullWidth"
        value={platform}
        onValueChange={(value) => onPlatform(value === "linkedin" || value === "meta" ? value : "all")}
      >
        <SegmentedControl.Item value="all">All</SegmentedControl.Item>
        <SegmentedControl.Item value="linkedin">LinkedIn</SegmentedControl.Item>
        <SegmentedControl.Item value="meta">Meta</SegmentedControl.Item>
      </SegmentedControl>
      {onClear ? (
        <Button type="button" preset="ghost" variant="secondary" size="sm" className="self-start px-ws-0" onClick={onClear}>Clear filters</Button>
      ) : null}
      <Accordion type="multiple" defaultValue={["format", "run"]}>
        <Accordion.Item value="format">
          <Accordion.Trigger className={FILTER_TRIGGER}>
            {FormatIcon ? <Accordion.Icon icon={FormatIcon} /> : null}
            <Accordion.Title>Format</Accordion.Title>
            {formats.size ? <span className="typography-number-xs text-ws-static-subtle">{formats.size}</span> : null}
            <FilterChevron />
          </Accordion.Trigger>
          <Accordion.Content className="facet-content">
            <Checkbox.Group aria-label="Format" className="-mx-[6px] flex flex-col items-stretch gap-ws-3 py-ws-4">
              {present.length ? present.map((item) => {
                const Icon = FORMAT_ICON[FORMAT_ICON_OF[item.id]];
                return (
                  <ListItem key={item.id} shouldDisplayCheckmark={false} className="w-full justify-start px-ws-5">
                    <Checkbox size="sm" checked={formats.has(item.id)} onCheckedChange={() => onFormat(item.id)}>
                      <Checkbox.Label className="flex items-center gap-ws-5">
                        {Icon ? <Icon className="size-ws-9" /> : null}
                        {item.label}
                      </Checkbox.Label>
                    </Checkbox>
                    <ListItem.Suffix className="ml-auto">
                      <span className="typography-number-xs tabular-nums text-ws-static-subtle">{numberFormat.format(formatCounts.get(item.id) ?? 0)}</span>
                    </ListItem.Suffix>
                  </ListItem>
                );
              }) : <p className="typography-body-sm px-ws-2 text-ws-static-subtle">No ads yet.</p>}
            </Checkbox.Group>
          </Accordion.Content>
        </Accordion.Item>
        {showRun ? (
          <Accordion.Item value="run">
            <Accordion.Trigger className={FILTER_TRIGGER}>
              <Accordion.Icon icon={RunIcon} />
              <Accordion.Title>Run</Accordion.Title>
              {run.size ? <span className="typography-number-xs text-ws-static-subtle">{run.size}</span> : null}
              <FilterChevron />
            </Accordion.Trigger>
            <Accordion.Content className="facet-content">
              <Checkbox.Group aria-label="Run" className="-mx-[6px] flex flex-col items-stretch gap-ws-3 py-ws-4">
                {RUN_FILTERS.map((item) => (
                  <ListItem key={item.id} shouldDisplayCheckmark={false} className="w-full justify-start px-ws-5">
                    <Checkbox size="sm" checked={run.has(item.id)} onCheckedChange={() => onRun(item.id)}>
                      <Checkbox.Label>{item.label}</Checkbox.Label>
                    </Checkbox>
                    <ListItem.Suffix className="ml-auto">
                      <span className="typography-number-xs tabular-nums text-ws-static-subtle">{numberFormat.format(runCounts.get(item.id) ?? 0)}</span>
                    </ListItem.Suffix>
                  </ListItem>
                ))}
              </Checkbox.Group>
            </Accordion.Content>
          </Accordion.Item>
        ) : null}
      </Accordion>
    </div>
  );
}

function RadarCard({
  ad,
  allowGenerate,
  remixing,
  onOpen,
  onRemix,
}: {
  ad: RadarAd;
  allowGenerate: boolean;
  remixing: boolean;
  onOpen: () => void;
  onRemix: () => void;
}) {
  const image = radarImage(ad);
  const [failed, setFailed] = useState(false);
  const title = ad.headline?.trim() || ad.introText?.trim() || ad.company;
  const run = runLabel(ad);
  return (
    <li className="group relative flex min-w-0 flex-col gap-ws-5">
      <button
        type="button"
        onClick={onOpen}
        aria-label={`${ad.company}, ${title}`}
        className="relative block aspect-square w-full overflow-hidden rounded-ws-container-lg bg-ws-static-background outline-none focus-visible:ring-2 focus-visible:ring-ws-static-strong"
      >
        {image && !failed ? (
          <img
            src={image}
            alt=""
            loading="lazy"
            referrerPolicy="no-referrer"
            draggable={false}
            className="h-full w-full object-contain"
            ref={(node) => {
              // An image that failed before hydration never fires onError.
              if (node?.complete && node.naturalWidth === 0) setFailed(true);
            }}
            onError={() => setFailed(true)}
          />
        ) : (
          <span className="typography-title-sm line-clamp-6 flex h-full w-full items-center p-ws-12 text-left text-ws-static-strong">{title}</span>
        )}
        {ad.format === "video" ? (
          <span className="absolute bottom-ws-5 left-ws-5 grid place-items-center rounded-ws-control-full bg-ws-static-overlay p-ws-3 text-ws-static-strong">
            <PlayIcon className="size-ws-9" />
          </span>
        ) : null}
      </button>
      {allowGenerate ? (
        <Button
          type="button"
          size="sm"
          preset="filled"
          variant="primary"
          disabled={remixing}
          className="absolute top-ws-5 right-ws-5 z-10 opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 group-has-focus-visible:opacity-100 data-[busy=true]:opacity-100"
          data-busy={remixing}
          onClick={onRemix}
        >
          <Button.Icon icon={RemixIcon} />
          {remixing ? "Reading…" : "Remix"}
        </Button>
      ) : null}
      <div className="flex min-w-0 flex-col gap-ws-3">
        <div className="flex min-w-0 items-center gap-ws-4">
          <BrandMark company={ad.company} />
          <p className="typography-label-md min-w-0 flex-1 truncate text-ws-static-strong">{ad.company}</p>
          {run ? <span className="typography-body-sm shrink-0 text-ws-static-subtle">{run}</span> : null}
        </div>
        <p className="typography-body-sm line-clamp-2 text-ws-static-base">{title}</p>
      </div>
    </li>
  );
}

function FirstRun({
  suggestions,
  hasKit,
  limit,
  onManage,
}: {
  suggestions: RadarSuggestion[];
  hasKit: boolean;
  limit: number;
  onManage: () => void;
}) {
  return (
    <EmptyState
      title="Watch your competitors' ads"
      art="radar"
      description={
        suggestions.length
          ? `Your brand kit names ${suggestions.length === 1 ? "one competitor" : `${suggestions.length} competitors`}. Confirm up to ${limit} and Adkin reads their LinkedIn and Meta ads for you.`
          : hasKit
            ? `Pick up to ${limit} competitors. Adkin reads their LinkedIn and Meta ads and keeps them here.`
            : `Add up to ${limit} competitors by name, website or LinkedIn page. Adkin reads their LinkedIn and Meta ads and keeps them here.`
      }
      action={
        <Button type="button" size="sm" onClick={onManage}>
          <Button.Icon icon={AddIcon} />
          Choose competitors
        </Button>
      }
    />
  );
}
