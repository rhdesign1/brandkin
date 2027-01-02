"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, useTransition, type ReactNode } from "react";
import { LibraryBrowser } from "@/components/library-browser";
import { ActiveFilterBar } from "@/components/active-filters";
import { CatalogContext } from "@/components/library-catalog";
import { clearFacet, defaultFilters, facetPatch, facetSelected, filterKey, parseFilters, serialize } from "@/lib/filters";
import { queryAds } from "@/lib/search";
import { valueLabel } from "@/lib/taxonomy";
import type { Ad, FacetKey, Filters, QueryResult } from "@/lib/types";

const FACETS = ["industry_code", "archetype", "hook_type", "format", "color_tags", "platform"] as const;
const COUNTED_FACETS: FacetKey[] = ["industry_code", "advertiser_stage", "archetype", "hook_type", "format", "color_tags"];

type SelectionValue = {
  filters: Filters;
  patch: (partial: Partial<Filters>) => void;
  toggle: (facet: string, code: string) => void;
  clearGroup: (facet: string) => void;
  clearAll: () => void;
};

type ResultsValue = {
  filters: Filters;
  result: QueryResult;
  showPending: boolean;
  ready: boolean;
};

const SelectionContext = createContext<SelectionValue | null>(null);
const ResultsContext = createContext<ResultsValue | null>(null);

let catalogRequest: Promise<Ad[] | null> | null = null;

function loadCatalog(): Promise<Ad[] | null> {
  if (!catalogRequest) {
    catalogRequest = fetch("/api/library/catalog")
      .then(async (response) => {
        if (!response.ok) {
          catalogRequest = null;
          return null;
        }
        const payload = (await response.json()) as { ads?: Ad[] };
        const ads = payload.ads ?? null;
        if (!ads) catalogRequest = null;
        return ads;
      })
      .catch(() => {
        catalogRequest = null;
        return null;
      });
  }
  return catalogRequest;
}

export function useFilterSelection(): SelectionValue | null {
  return useContext(SelectionContext);
}

export function useFilterResults(): ResultsValue | null {
  return useContext(ResultsContext);
}

export function LibraryQuery({
  initialFilters,
  initialResult,
  catalog: provided,
  path = "/",
  children,
}: {
  initialFilters: Filters;
  initialResult: QueryResult;
  catalog?: Ad[] | null;
  path?: string;
  children: ReactNode;
}) {
  const [filters, setFilters] = useState(initialFilters);
  const [deferred, setDeferred] = useState(initialFilters);
  const filtersRef = useRef(filters);
  const [catalog, setCatalog] = useState<Ad[] | null>(provided ?? null);
  const [pending, startTransition] = useTransition();
  const [showPending, setShowPending] = useState(false);
  const catalogPending = catalog == null && filterKey(filters) !== filterKey(initialFilters);
  const busy = pending || catalogPending;

  useEffect(() => {
    if (provided) return;
    let cancel = false;
    void loadCatalog().then((ads) => {
      if (!cancel && ads) startTransition(() => setCatalog(ads));
    });
    return () => { cancel = true; };
  }, [provided]);

  useEffect(() => {
    if (!busy) {
      setShowPending(false);
      return;
    }
    const timer = window.setTimeout(() => setShowPending(true), 400);
    return () => window.clearTimeout(timer);
  }, [busy]);

  useEffect(() => {
    function onPop() {
      const next = parseFilters(new URLSearchParams(window.location.search));
      const current = filtersRef.current;
      setFilters(next);
      if (filterKey(current) === filterKey(next)) return;
      startTransition(() => setDeferred(next));
    }
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  const result = useMemo(() => {
    if (!catalog) return initialResult;
    return queryAds(catalog, deferred, initialResult.mode, { all: true, facets: COUNTED_FACETS });
  }, [catalog, deferred, initialResult]);

  filtersRef.current = filters;
  const commit = useCallback((next: Filters) => {
    const ad = new URLSearchParams(window.location.search).get("ad");
    const value = { ...next, page: 1, ad };
    setFilters(value);
    const qs = serialize(value);
    window.history.replaceState(window.history.state, "", qs ? `${path}?${qs}` : path);
    startTransition(() => setDeferred(value));
  }, [path]);
  const patch = useCallback((partial: Partial<Filters>) => commit({ ...filtersRef.current, ...partial }), [commit]);
  const toggle = useCallback((facet: string, code: string) => {
    const current = filtersRef.current;
    commit({ ...current, ...facetPatch(current, facet, code) });
  }, [commit]);
  const clearGroup = useCallback((facet: string) => commit(clearFacet(filtersRef.current, facet)), [commit]);
  const clearAll = useCallback(() => commit(defaultFilters()), [commit]);

  const selection = useMemo(() => ({ filters, patch, toggle, clearGroup, clearAll }), [filters, patch, toggle, clearGroup, clearAll]);
  const shownFilters = catalog ? deferred : initialFilters;
  const results = useMemo(() => ({ filters: shownFilters, result, showPending, ready: catalog != null }), [shownFilters, result, showPending, catalog]);

  return (
    <SelectionContext.Provider value={selection}>
      <ResultsContext.Provider value={results}>
        <CatalogContext.Provider value={catalog}>{children}</CatalogContext.Provider>
      </ResultsContext.Provider>
    </SelectionContext.Provider>
  );
}

function ResetBridge({ slot }: { slot: { current: () => void } }) {
  const selection = useFilterSelection();
  if (selection) slot.current = selection.clearAll;
  return null;
}

export function LiveLibrary({
  serveMedia,
  focus,
  allowSimilar,
  allowGenerate,
  canRemove,
  path = "/",
  onlySaved = false,
  onlyGenerated = false,
}: {
  serveMedia: boolean;
  focus: Ad | null;
  allowSimilar: boolean;
  allowGenerate: boolean;
  canRemove: boolean;
  path?: string;
  onlySaved?: boolean;
  onlyGenerated?: boolean;
}) {
  const results = useFilterResults();
  const reset = useRef<() => void>(() => {});
  const onReset = useCallback(() => reset.current(), []);
  if (!results) return null;
  return (
    <div className="flex min-h-full flex-1 flex-col" data-pending={results.showPending || undefined} data-result-total={results.result.total} data-filter-ready={results.ready ? "" : undefined} aria-busy={results.showPending || undefined}>
      <ResetBridge slot={reset} />
      {results.showPending ? <p className="typography-caption-md text-ws-static-subtle mb-ws-4">Updating results</p> : null}
      <LibraryBrowser
        onReset={onReset}
        key={results.ready ? filterKey(results.filters) : "seed"}
        filters={results.filters}
        initialAds={results.result.ads}
        total={results.result.total}
        serveMedia={serveMedia}
        focus={focus}
        allowSimilar={allowSimilar}
        allowGenerate={allowGenerate}
        canRemove={canRemove}
        path={path}
        onlySaved={onlySaved}
        onlyGenerated={onlyGenerated}
      />
    </div>
  );
}

export function LivePinned() {
  const selection = useFilterSelection();
  if (!selection) return null;
  const labels: Record<string, string> = { industry_code: "Industry", archetype: "Archetype", hook_type: "Hook", format: "Format", color_tags: "Colour", platform: "Platform" };
  const chips: { key: string; label: string; patch: Partial<Filters> }[] = [];
  if (selection.filters.q) chips.push({ key: "q", label: `“${selection.filters.q}”`, patch: { q: "" } });
  if (selection.filters.untagged) chips.push({ key: "untagged", label: `Untagged ${labels[selection.filters.untagged] ?? selection.filters.untagged}`, patch: { untagged: null } });
  for (const facet of FACETS) {
    for (const code of facetSelected(selection.filters, facet)) {
      chips.push({
        key: `${facet}:${code}`,
        label: `${labels[facet] ?? facet}: ${valueLabel(facet, code)}`,
        patch: facetPatch(selection.filters, facet, code),
      });
    }
  }
  if (!chips.length) return null;
  return (
    <ActiveFilterBar
      chips={chips.map((chip) => ({ key: chip.key, label: chip.label, href: chip.key }))}
      clearHref="/"
      onRemove={(key) => {
        const chip = chips.find((item) => item.key === key);
        if (chip) selection.patch(chip.patch);
      }}
      onClear={() => selection.clearAll()}
    />
  );
}

export function ClearSimilar() {
  const selection = useFilterSelection();
  if (!selection) return null;
  return <button type="button" className="underline" onClick={() => selection.patch({ similar: null })}>Clear</button>;
}
