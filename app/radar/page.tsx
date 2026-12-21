import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { RadarView } from "@/components/radar/radar-view";
import { FilterPanelProvider } from "@/components/filter-panel";
import { GeneratePrompt } from "@/components/generate-prompt";
import { OnboardingGate } from "@/components/onboarding-gate";
import { currentActor } from "@/lib/actor";
import { clerkConfigured } from "@/lib/auth";
import { FILTER_PANEL_COOKIE, filterPanelOpen } from "@/lib/filter-panel-state";
import { nameKey } from "@/lib/generate/competitors";
import { loadBrandKit } from "@/lib/generate/store";
import { pendingCandidateCount } from "@/lib/inbox";
import { capabilities } from "@/lib/plan";
import { confirmedCompetitors } from "@/lib/radar/import";
import { radarProvider } from "@/lib/radar/provider";
import { listRadarAds, listWatched, radarStorage } from "@/lib/radar/store";
import { competitorLimit, type RadarAd, type RadarCompetitor, type RadarSuggestion } from "@/lib/radar/types";

export const dynamic = "force-dynamic";

export const metadata = { title: "Competition Radar · Adkin" };

/** The radar reads only what is stored. Reading ads from LinkedIn happens when someone watches or refreshes a competitor. */
export default async function RadarPage({ searchParams }: { searchParams: Promise<{ ad?: string | string[] }> }) {
  const actor = await currentActor();
  if (!actor) redirect("/sign-in");
  const caps = capabilities(actor.plan);
  const open = filterPanelOpen((await cookies()).get(FILTER_PANEL_COOKIE)?.value);
  const requested = (await searchParams).ad;
  const initialOpen = typeof requested === "string" && requested ? requested : null;

  let competitors: RadarCompetitor[] = [];
  let ads: RadarAd[] = [];
  let ready = radarStorage();
  if (ready) {
    try {
      competitors = await listWatched(actor.userId);
      ads = await listRadarAds(competitors);
    } catch {
      // The radar tables are missing until the migration runs.
      ready = false;
    }
  }

  const [kit, pending] = await Promise.all([
    loadBrandKit(actor.userId).catch(() => null),
    caps.inbox ? pendingCandidateCount() : Promise.resolve(null),
  ]);
  const watched = new Set(competitors.map((item) => nameKey(item.name)));
  const suggestions: RadarSuggestion[] = (kit?.business.competitors ?? [])
    .filter((item) => item.state !== "rejected" && !watched.has(nameKey(item.name)))
    .map((item) => ({ name: item.name, domain: item.domain || null, reason: item.reason || "" }));
  const fromKit = confirmedCompetitors(kit).filter((item) => !watched.has(nameKey(item.name)));

  return (
    <>
      <FilterPanelProvider initialOpen={open}>
        <RadarView
          plan={actor.plan}
          limit={competitorLimit(actor.plan)}
          competitors={competitors}
          ads={ads}
          suggestions={suggestions}
          fromKit={fromKit}
          hasKit={Boolean(kit)}
          ready={ready}
          reading={radarProvider().configured()}
          allowGenerate={caps.generate}
          admin={caps.inbox}
          pending={pending}
          clerk={clerkConfigured()}
          initialOpen={initialOpen}
        />
      </FilterPanelProvider>
      <OnboardingGate />
      {caps.generate ? <GeneratePrompt /> : null}
    </>
  );
}
