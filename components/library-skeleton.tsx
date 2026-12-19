"use client";

import { Accordion } from "@wideset/react";
import { FACET_ICON, FILTER_TRIGGER, FilterChevron } from "@/components/filter-column-icons";
import { AppShell, LibraryCrumb } from "@/components/app-shell";
import { FilterColumn, FilterPanelProvider, FilterToggle } from "@/components/filter-panel";
import { GeneratePrompt } from "@/components/generate-prompt";
import { GhostMasonry } from "@/components/ghost-card";
import { LibraryFilterHeader, LibrarySort } from "@/components/library-filter-header";
import { defaultFilters, href } from "@/lib/filters";

const GROUPS: { key: string; label: string; icon: (typeof FACET_ICON)[string] }[] = [
  { key: "industry", label: "Industry", icon: FACET_ICON.industry_code },
  { key: "archetype", label: "Archetype", icon: FACET_ICON.archetype },
  { key: "hook", label: "Hook", icon: FACET_ICON.hook_type },
  { key: "format", label: "Format", icon: FACET_ICON.format },
  { key: "colour", label: "Colour", icon: FACET_ICON.color_tags },
];

const ROW_WIDTHS = ["62%", "48%", "70%", "55%", "40%", "66%", "52%", "45%", "58%", "50%"];

/** Grey rows where a filter's values will be, so open groups do not look empty while the library loads. */
function FacetRowsPlaceholder() {
  return (
    <div aria-hidden className="flex w-full flex-col gap-ws-3 py-ws-4">
      {ROW_WIDTHS.map((width, index) => (
        <div key={index} className="flex animate-pulse items-center gap-ws-5 py-ws-3 motion-reduce:animate-none">
          <span className="size-ws-9 shrink-0 rounded-ws-control-sm bg-ws-static-background" />
          <span className="h-ws-5 rounded-full bg-ws-static-background" style={{ width }} />
          <span className="ml-auto h-ws-5 w-ws-12 rounded-full bg-ws-static-background" />
        </div>
      ))}
    </div>
  );
}

/** The library chrome, with only the ad grid still empty. */
export function LibrarySkeleton({
  admin = false,
  clerk = false,
  showFilters = true,
  generate = false,
}: {
  admin?: boolean;
  clerk?: boolean;
  showFilters?: boolean;
  generate?: boolean;
}) {
  const filters = defaultFilters();
  return (
    <>
      <FilterPanelProvider initialOpen={showFilters}>
        <AppShell
          active="library"
          admin={admin}
          clerk={clerk}
          crumb={<LibraryCrumb />}
          scroll={!showFilters}
          rail={showFilters ? <FilterToggle /> : null}
          actions={showFilters ? (
            <LibrarySort
              value={filters.sort}
              hrefs={{
                relevance: href(filters, { sort: "relevance" }),
                quality: href(filters, { sort: "quality" }),
                run_days: href(filters, { sort: "run_days" }),
                newest: href(filters, { sort: "newest" }),
              }}
            />
          ) : null}
        >
          <h1 className="sr-only">Library</h1>
          <div className={showFilters ? "flex min-h-0 flex-1" : "px-ws-9 pt-ws-9 pb-ws-28"}>
            {showFilters ? (
              <FilterColumn>
                <LibraryFilterHeader
                  platform="all"
                  platformHrefs={{
                    all: href(filters, { platform: [] }),
                    LinkedIn: href(filters, { platform: ["LinkedIn"] }),
                    Meta: href(filters, { platform: ["Meta"] }),
                  }}
                  q=""
                  hidden={[]}
                />
                <Accordion type="multiple" defaultValue={["industry", "archetype"]}>
                  {GROUPS.map((group) => (
                    <Accordion.Item key={group.key} value={group.key}>
                      <Accordion.Trigger className={FILTER_TRIGGER}>
                        <Accordion.Icon icon={group.icon} />
                        <Accordion.Title>{group.label}</Accordion.Title>
                        <FilterChevron />
                      </Accordion.Trigger>
                      <Accordion.Content>
                        <FacetRowsPlaceholder />
                      </Accordion.Content>
                    </Accordion.Item>
                  ))}
                </Accordion>
              </FilterColumn>
            ) : null}
            <div className={showFilters ? "min-h-0 min-w-0 flex-1 overflow-auto px-ws-9 pt-ws-9 pb-ws-28" : undefined}>
              <GhostMasonry />
            </div>
          </div>
        </AppShell>
      </FilterPanelProvider>
      {generate ? <GeneratePrompt /> : null}
    </>
  );
}
