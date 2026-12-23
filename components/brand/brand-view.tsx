"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { Button, IconButton, InlineAlert, Tabs } from "@wideset/react";
import { RefreshIcon } from "@hugeicons/core-free-icons";
import type { AccountProfile } from "@/components/account-menu";
import { AppShell, Crumb } from "@/components/app-shell";
import { hi } from "@/components/hugeicon";
import { AdsTab } from "@/components/brand/ads-tab";
import { CompetitorsTab } from "@/components/brand/competitors-tab";
import { AnswersEditor, PositioningOnlyEditor, ProofEditor, QuotesEditor, RulesEditor, VoiceEditor } from "@/components/brand/editors";
import { ProfileTab } from "@/components/brand/profile-tab";
import { StrengthCard } from "@/components/brand/strength-card";
import { VoiceTab } from "@/components/brand/voice-tab";
import { BrandEditor, ButtonsEditor, BuyersEditor, ColorsEditor, CustomersEditor, PanelFrame, ProductsEditor, TypeEditor, VisualEditor, type EditorProps } from "@/components/onboarding-bento";
import { asBrandTab, brandStrength, type BrandPanel, type BrandTab, type StrengthItem } from "@/lib/brand-strength";
import { keepKit } from "@/lib/generate/stored-kit";
import { coerceBrandKit, type BrandKit } from "@/lib/generate/types";

const TABS: { id: BrandTab; label: string }[] = [
  { id: "profile", label: "Profile" },
  { id: "voice", label: "Voice" },
  { id: "competitors", label: "Competitors" },
  { id: "ads", label: "Ads" },
];

const PANELS: Record<BrandPanel, { title: string; Editor: (props: EditorProps) => React.ReactNode }> = {
  brand: { title: "Logo, name and what you do", Editor: BrandEditor },
  answers: { title: "Your ads", Editor: AnswersEditor },
  buyers: { title: "Who buys", Editor: BuyersEditor },
  products: { title: "What you sell", Editor: ProductsEditor },
  colors: { title: "Colors", Editor: ColorsEditor },
  type: { title: "Fonts", Editor: TypeEditor },
  buttons: { title: "Buttons", Editor: ButtonsEditor },
  visual: { title: "Look of the images", Editor: VisualEditor },
  positioning: { title: "Positioning", Editor: PositioningOnlyEditor },
  voice: { title: "Tone of voice", Editor: VoiceEditor },
  proof: { title: "Proof", Editor: ProofEditor },
  customers: { title: "Customers", Editor: CustomersEditor },
  quotes: { title: "Customer quotes", Editor: QuotesEditor },
  rules: { title: "Rules and legal lines", Editor: RulesEditor },
};

const RereadIcon = hi(RefreshIcon);
const SAVE_DELAY = 600;

/** Lines left empty while typing never reach the saved kit. */
function forSave(kit: BrandKit): BrandKit {
  return { ...kit, proof: kit.proof.map((line) => line.trim()).filter(Boolean) };
}

/**
 * The brand in this browser and on the server. A change shows at once and is saved a moment after the
 * last one, one request at a time so an older save never lands on a newer one.
 */
function useSavedKit(initial: BrandKit) {
  const [kit, setKit] = useState(initial);
  const [failed, setFailed] = useState(false);
  const latest = useRef(initial);
  const dirty = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const queue = useRef<Promise<void>>(Promise.resolve());

  const flush = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    // A kit cannot be saved without a name; the next edit tries again.
    if (!dirty.current || !latest.current.name.trim()) return;
    dirty.current = false;
    const body = forSave(latest.current);
    try {
      keepKit(body);
    } catch {
      // Full storage: the server copy still saves.
    }
    queue.current = queue.current.then(async () => {
      try {
        const response = await fetch("/api/generate/kit", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ kit: body }) });
        if (!response.ok) throw new Error("not saved");
        setFailed(false);
      } catch {
        dirty.current = true;
        setFailed(true);
      }
    });
  }, []);

  const update = useCallback((change: (kit: BrandKit) => BrandKit) => {
    latest.current = change(latest.current);
    dirty.current = true;
    setKit(latest.current);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(flush, SAVE_DELAY);
  }, [flush]);

  /** Takes over a kit the server has already saved. */
  const replace = useCallback((next: BrandKit) => {
    latest.current = next;
    setKit(next);
    try {
      keepKit(next);
    } catch {
      // The server has it.
    }
  }, []);

  useEffect(() => {
    window.addEventListener("pagehide", flush);
    return () => {
      window.removeEventListener("pagehide", flush);
      flush();
    };
  }, [flush]);

  return { kit, latest, update, replace, flush, failed };
}

/** Reads the brand's site again for its logo, type and quotes. What the person changed meanwhile stays. */
async function rereadSite(kit: BrandKit, onStage: (stage: string) => void): Promise<BrandKit> {
  const response = await fetch("/api/generate/kit", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ refresh: true, kit }) });
  if (!response.ok || !response.body) {
    const payload = (await response.json().catch(() => ({}))) as { error?: string };
    throw new Error(payload.error || "The site could not be read.");
  }
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let ready: BrandKit | null = null;
  while (true) {
    const chunk = await reader.read();
    if (chunk.done) break;
    buffer += decoder.decode(chunk.value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() || "";
    for (const line of lines) {
      if (!line.trim()) continue;
      const event = JSON.parse(line) as { stage?: string; error?: string; kit?: BrandKit };
      if (event.stage) onStage(event.stage);
      if (event.error) throw new Error(event.error);
      if (event.kit) ready = event.kit;
    }
  }
  const next = coerceBrandKit(ready);
  if (!next) throw new Error("The site did not return a brand.");
  return next;
}

export function BrandView({ initial, initialTab, clerk, admin, profile }: { initial: BrandKit; initialTab: BrandTab; clerk: boolean; admin: boolean; profile?: AccountProfile | null }) {
  const { kit, latest, update, replace, flush, failed } = useSavedKit(initial);
  const [tab, setTab] = useState<BrandTab>(initialTab);
  const [panel, setPanel] = useState<BrandPanel | null>(null);
  const [shownPanel, setShownPanel] = useState<BrandPanel>("brand");
  const [stage, setStage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  function openTab(next: BrandTab) {
    setTab(next);
    const url = new URL(window.location.href);
    if (next === "profile") url.searchParams.delete("tab");
    else url.searchParams.set("tab", next);
    window.history.replaceState(null, "", url);
  }

  // The panel keeps its content while it slides away.
  function edit(next: BrandPanel) {
    setShownPanel(next);
    setPanel(next);
  }

  function fill(item: StrengthItem) {
    if (item.tab !== tab) openTab(item.tab);
    if (item.panel) edit(item.panel);
  }

  async function reread() {
    flush();
    const base = latest.current;
    setStage("Opening the homepage");
    setError(null);
    try {
      const next = await rereadSite(base, setStage);
      const now = latest.current;
      if (now === base) replace(next);
      else {
        const edited = Object.fromEntries((Object.keys(now) as (keyof BrandKit)[]).filter((key) => now[key] !== base[key]).map((key) => [key, now[key]]));
        update(() => ({ ...next, ...edited }));
      }
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "The site could not be read.");
    } finally {
      setStage(null);
    }
  }

  // The sidebar links to one missing thing, /brand?add=logo. It opens here, and the address goes back to normal.
  const asked = useSearchParams().get("add");
  useEffect(() => {
    if (!asked) return;
    const url = new URL(window.location.href);
    url.searchParams.delete("add");
    window.history.replaceState(null, "", url);
    const item = brandStrength(latest.current).items.find((entry) => entry.id === asked);
    if (item) fill(item);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only a new ask opens an editor
  }, [asked]);

  const { title, Editor } = PANELS[shownPanel];
  return (
    <AppShell
      active="brand"
      kit={kit}
      crumb={<Crumb items={[{ label: "Brand", onClick: () => openTab("profile") }, TABS.find((item) => item.id === tab)?.label ?? "Profile"]} />}
      actions={(
        <>
          {kit.website ? <span className="sm:hidden"><IconButton type="button" icon={RereadIcon} aria-label="Read website again" preset="ghost" variant="secondary" size="sm" disabled={stage !== null} onClick={() => void reread()} /></span> : null}
          {kit.website ? (
            <span className="max-sm:hidden">
              <Button type="button" preset="ghost" variant="secondary" size="sm" disabled={stage !== null} onClick={() => void reread()}>
                <span aria-live="polite">{stage ? `${stage}…` : "Read website again"}</span>
              </Button>
            </span>
          ) : null}
          <Button asChild size="sm"><Link href="/home">Make ads</Link></Button>
        </>
      )}
      clerk={clerk}
      admin={admin}
      profile={profile}
    >
      <h1 className="sr-only">Brand</h1>
      <div className="mx-auto w-full max-w-[1120px] px-ws-12 pt-ws-9 pb-ws-16">
        <Tabs value={tab} onValueChange={(value) => openTab(asBrandTab(value))} activationMode="manual">
          <Tabs.List aria-label="Brand sections" className="scroll-hide w-full overflow-x-auto">
            {TABS.map((item) => <Tabs.Item key={item.id} value={item.id}><Tabs.Label>{item.label}</Tabs.Label></Tabs.Item>)}
          </Tabs.List>
          {error ? <InlineAlert className="mt-ws-9" status="error" persistent message={error} /> : null}
          {failed ? <InlineAlert className="mt-ws-9" status="error" persistent message="Your last change did not save. Check your connection and try again."><InlineAlert.Action onClick={flush}>Try again</InlineAlert.Action></InlineAlert> : null}
          <div className="mt-ws-12 grid items-start gap-ws-12 lg:grid-cols-[minmax(0,1fr)_300px]">
            <div className="min-w-0 max-lg:order-2">
              <Tabs.Content value="profile" tabIndex={-1}><ProfileTab kit={kit} onEdit={edit} /></Tabs.Content>
              <Tabs.Content value="voice" tabIndex={-1}><VoiceTab kit={kit} onEdit={edit} onUpdate={update} /></Tabs.Content>
              <Tabs.Content value="competitors" tabIndex={-1}><CompetitorsTab kit={kit} onUpdate={update} /></Tabs.Content>
              <Tabs.Content value="ads" tabIndex={-1}><AdsTab kit={kit} onUpdate={update} /></Tabs.Content>
            </div>
            <aside className="lg:sticky lg:top-ws-9" aria-label="Brand strength"><StrengthCard kit={kit} onOpen={fill} /></aside>
          </div>
        </Tabs>
      </div>
      <PanelFrame title={title} open={panel !== null} onClose={() => setPanel(null)}>
        <Editor key={shownPanel} kit={kit} onChange={(next) => update(() => next)} />
      </PanelFrame>
    </AppShell>
  );
}
