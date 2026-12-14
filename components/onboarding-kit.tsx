"use client";

import { useCallback, useEffect, useRef, useState, type ChangeEvent, type ReactNode } from "react";
import { AppShell, Crumb } from "@/components/app-shell";
import type { AccountProfile } from "@/components/account-menu";
import { AccountPreview } from "@/components/auth-screen";
import { AuthCollage } from "@/components/auth-collage";
import { ProductMark } from "@/components/product-mark";
import { Button, InlineAlert, ProgressStepper, ProgressTracker, StatusBadge, TextInput } from "@wideset/react";
import { shapeFromRadius } from "@/lib/generate/kit-shape";
import { brandSteps, continueAccount, nextBrandStep, previewSteps, previousBrandStep, switchAccount, type BrandStep } from "@/lib/onboarding-path";
import { AboutStep, AssetsStep, CompetitorsStep, ProfilePanel, ProfileStep, type ReadingState } from "@/components/onboarding-business";
import { ArrowDown01Icon, Globe02Icon, SparklesIcon } from "@hugeicons/core-free-icons";
import { Hi, hi } from "@/components/hugeicon";
import { coerceBrandKit, emptyBusiness, emptyLogo, emptyVisual, type BrandKit, type BusinessProfile, type KitButton, type KitColor, type KitFont, type KitLogo, type VisualStyle } from "@/lib/generate/types";

type Step = "signup" | "signin" | "verify" | BrandStep;

const STEPS: { id: Step; label: string }[] = brandSteps.map((item) => ({ id: item.id, label: item.label }));

/** Steps whose right-hand board is the business profile rather than the visual kit. */
const BUSINESS_STEPS: Step[] = ["about", "profile", "assets", "competitors"];

function hostOf(url: string): string {
  return url.trim().replace(/^https?:\/\//, "").replace(/^www\./, "").replace(/\/.*$/, "");
}

/** Keep what the person answered while the site was read; take the rest from the reading. */
function withAnswers(kit: BrandKit, answers: BusinessProfile): BrandKit {
  return {
    ...kit,
    business: {
      ...kit.business,
      goals: answers.goals,
      platforms: answers.platforms,
      sellsTo: answers.sellsTo ?? kit.business.sellsTo,
    },
  };
}

type Found = {
  name?: string;
  logo?: KitLogo;
  colors?: KitColor[];
  fonts?: KitFont[];
  buttons?: KitButton[];
  visual?: VisualStyle;
};

export function OnboardingKit({
  open,
  preview = false,
  savedKit = null,
  kitReady = true,
  clerk = false,
  admin = false,
  profile = undefined,
  surface = "flow",
  onClose,
  onSaved,
}: {
  open: boolean;
  preview?: boolean;
  savedKit?: BrandKit | null;
  kitReady?: boolean;
  clerk?: boolean;
  admin?: boolean;
  profile?: AccountProfile | null;
  /** First-time onboarding keeps the setup sidebar. A saved kit opens in the account area. */
  surface?: "flow" | "account";
  onClose: () => void;
  onSaved: (kit: BrandKit) => void;
}) {
  const [step, setStep] = useState<Step>(preview ? "signup" : "source");
  const [website, setWebsite] = useState("");
  const [figma, setFigma] = useState("");
  const [showFigma, setShowFigma] = useState(false);
  const [stage, setStage] = useState("Opening the homepage");
  const [seenStages, setSeenStages] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [kit, setKit] = useState<BrandKit | null>(null);
  const [found, setFound] = useState<Found>({});
  const [revising, setRevising] = useState(false);
  const [answers, setAnswers] = useState<BusinessProfile>(emptyBusiness);
  const answersRef = useRef(answers);
  answersRef.current = answers;
  const nextRef = useRef<() => void>(() => undefined);
  const topRef = useRef<HTMLDivElement>(null);
  /** Where the previous step sat in the flow, so the next one slides in from the right side. */
  const shownIndex = useRef(stepOrder(step));
  const direction = stepOrder(step) >= shownIndex.current ? "forward" : "back";
  useEffect(() => {
    shownIndex.current = stepOrder(step);
  }, [step]);
  const pendingSignIn = useRef(false);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (preview || !open || !savedKit || revising || busy) return;
    const kit = coerceBrandKit(savedKit);
    if (!kit) return;
    setKit((current) => current ?? kit);
    setAnswers((current) => (current.goals.length ? current : kit.business));
    setStep((current) => (current === "source" ? "done" : current));
  }, [preview, open, savedKit, revising, busy]);

  useEffect(() => {
    if (!open) return;
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        return;
      }
      if (event.key !== "Enter" || event.shiftKey || event.metaKey || event.ctrlKey) return;
      const tag = (event.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      event.preventDefault();
      nextRef.current();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, step]);

  // A new step starts at its heading, not where the last one was scrolled to.
  useEffect(() => {
    let node: HTMLElement | null = topRef.current;
    while (node) {
      if (node.scrollTop > 0) node.scrollTop = 0;
      node = node.parentElement;
    }
    window.scrollTo(0, 0);
  }, [step]);

  async function crawl() {
    if (!website.trim() && !figma.trim()) return;
    setBusy(true);
    setError(null);
    setFound({});
    setKit(null);
    setSeenStages([]);
    setStage(website.trim() ? "Opening the homepage" : "Reading Figma styles");
    setStep("about");
    try {
      const response = await fetch("/api/generate/kit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ website, figmaUrl: figma || null, preview: preview || undefined }),
      });
      if (!response.ok || !response.body) {
        const payload = await response.json().catch(() => ({})) as { error?: string };
        throw new Error(payload.error || "The crawl did not start.");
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
          const event = JSON.parse(line) as { stage?: string; error?: string; kit?: BrandKit; found?: Found };
          if (event.stage) {
            setStage(event.stage);
            setSeenStages((current) => current.includes(event.stage!) ? current : [...current, event.stage!]);
          }
          if (event.found) setFound((current) => ({ ...current, ...event.found }));
          if (event.error) throw new Error(event.error);
          if (event.kit) ready = event.kit;
        }
      }
      if (!ready) throw new Error("The site did not return a brand kit.");
      const read = coerceBrandKit(ready) ?? ready;
      setKit(withAnswers(read, answersRef.current));
      setStep((current) => (current === "reading" ? "profile" : current));
      setRevising(false);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not read the site.");
    } finally {
      setBusy(false);
    }
  }

  function save() {
    if (!kit) return;
    const next = { ...kit, figmaUrl: figma.trim() || kit.figmaUrl, business: { ...kit.business, confirmedAt: new Date().toISOString() } };
    if (!preview) {
      localStorage.setItem("brandkin.kit", JSON.stringify(next));
      localStorage.setItem("brandkin.onboarding.status", "finished");
      void fetch("/api/generate/kit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kit: next }),
      }).catch(() => undefined);
    }
    setRevising(false);
    onSaved(next);
  }

  function leaveAccount(account: "signup" | "signin" | "verify") {
    if (account === "signin" && !kitReady) {
      pendingSignIn.current = true;
      return;
    }
    pendingSignIn.current = false;
    const next = continueAccount(account, Boolean(savedKit?.name));
    if (next === "library") onCloseRef.current();
    else setStep(next);
  }

  useEffect(() => {
    if (!kitReady || !pendingSignIn.current) return;
    pendingSignIn.current = false;
    const next = continueAccount("signin", Boolean(savedKit?.name));
    if (next === "library") onCloseRef.current();
    else setStep(next);
  }, [kitReady, savedKit]);

  function goNext() {
    if (step === "signup" || step === "signin" || step === "verify") {
      leaveAccount(step);
      return;
    }
    if (step === "source") {
      void crawl();
      return;
    }
    if (step === "about" && answers.goals.length === 0) return;
    if (step === "done") {
      save();
      return;
    }
    if (step !== "about" && step !== "reading" && !kit) return;
    const following = nextBrandStep(step, Boolean(kit));
    if (following) setStep(following);
  }
  nextRef.current = goNext;

  function goBack() {
    if (step === "signup" || step === "signin" || step === "verify") return;
    const previous = previousBrandStep(step);
    if (previous) setStep(previous);
  }

  /** Answers live in their own state until the kit arrives, then in the kit. */
  function setBusinessAnswers(next: BusinessProfile) {
    setAnswers(next);
    setKit((current) => (current ? withAnswers(current, next) : current));
  }

  const updateKit = useCallback((update: (kit: BrandKit) => BrandKit) => {
    setKit((current) => (current ? update(current) : current));
  }, []);

  if (!open) return null;

  const steps = preview ? previewSteps.map((item) => ({ id: item.id as Step, label: item.label })) : STEPS;
  const reading: ReadingState = { host: hostOf(kit?.website || website), stage, busy, ready: Boolean(kit), error };
  const business = kit ? kit.business : answers;
  const account = step === "signup" || step === "signin" || step === "verify";

  const stepContent = (
    <>
      {step === "source" ? <SourceStep website={website} figma={figma} showFigma={showFigma} busy={busy} onWebsite={setWebsite} onFigma={setFigma} onToggleFigma={() => setShowFigma(true)} onSubmit={() => void crawl()} /> : null}
      {step === "about" ? <AboutStep business={business} reading={reading} onChange={setBusinessAnswers} onBack={goBack} onNext={goNext} /> : null}
      {step === "reading" ? <ReadingStep stage={stage} seen={seenStages} found={found} busy={busy} error={error} onRetry={() => setStep("source")} /> : null}
      {kit && step === "profile" ? <ProfileStep kit={kit} onChange={setKit} onBack={goBack} onNext={() => setStep("logo")} /> : null}
      {kit && step === "logo" ? <LogoStep kit={kit} setKit={setKit} onNext={() => setStep("colors")} onBack={goBack} /> : null}
      {kit && step === "colors" ? <ColorsStep kit={kit} setKit={setKit} onNext={() => setStep("fonts")} onBack={goBack} /> : null}
      {kit && step === "fonts" ? <FontsStep kit={kit} setKit={setKit} onNext={() => setStep("buttons")} onBack={goBack} /> : null}
      {kit && step === "buttons" ? <ButtonsStep kit={kit} setKit={setKit} onNext={() => setStep("visual")} onBack={goBack} /> : null}
      {kit && step === "visual" ? <VisualStep kit={kit} setKit={setKit} onNext={() => setStep("assets")} onBack={goBack} /> : null}
      {kit && step === "assets" ? <AssetsStep kit={kit} onChange={updateKit} onBack={goBack} onNext={() => setStep("competitors")} /> : null}
      {kit && step === "competitors" ? <CompetitorsStep kit={kit} onChange={updateKit} onBack={goBack} onNext={() => setStep("done")} /> : null}
      {kit && step === "done" ? <DoneStep kit={kit} onStart={save} onReread={() => { setRevising(true); setKit(null); setStep("source"); }} onReview={() => setStep("profile")} /> : null}
    </>
  );
  const stepError = error && step !== "about" && step !== "reading" ? <InlineAlert status="error" className="mb-ws-12">{error}</InlineAlert> : null;
  const flowSteps = steps.filter((item) => item.id !== "signup" && item.id !== "signin" && item.id !== "verify");
  const flowIndex = flowSteps.findIndex((item) => item.id === step);
  // "Reading" is a waiting room, not a step of its own: the side list shows the business step it fills.
  const sideSteps = flowSteps.filter((item) => item.id !== "reading");
  const sideIndex = sideSteps.findIndex((item) => item.id === (step === "reading" ? "profile" : step));
  const goToStep = (index: number) => {
    const target = sideSteps[index];
    if (!target || index >= sideIndex) return;
    const needsKit = target.id !== "source" && target.id !== "about";
    if (needsKit && !kit) return;
    setStep(target.id);
  };

  if (surface === "account") {
    return (
      <AppShell
        crumb={<Crumb items={["Brand kit"]} />}
        actions={<Button type="button" preset="border" variant="secondary" size="sm" onClick={onClose}>Browse the library</Button>}
        clerk={clerk}
        admin={admin}
        profile={profile}
      >
        <div ref={topRef} />
        <div className="grid min-h-[calc(100vh-84px)] gap-10 px-8 pt-8 pb-8 lg:grid-cols-[minmax(0,1fr)_560px] lg:px-16">
          <div className="max-w-[540px] pt-6">
            {stepError}
            {stepContent}
          </div>
          {BUSINESS_STEPS.includes(step) ? <ProfilePanel kit={kit} business={business} reading={reading} /> : <KitPanel step={step} kit={kit} found={found} website={website} />}
        </div>
      </AppShell>
    );
  }

  return (
    <div className="fixed inset-0 z-50 overflow-auto bg-ws-static-background text-ws-static-strong" role="dialog" aria-label="Brand kit onboarding" data-onboarding-step={step}>
      {account ? (
        <div className="grid min-h-full grid-cols-1 md:grid-cols-2 md:p-3 xl:grid-cols-[1fr_820px]">
          <div className="flex flex-col px-7 py-5">
            <p className="flex items-center gap-2.5 text-[16px] font-medium tracking-[-0.015em]"><ProductMark />Adkin</p>
            <div className="mx-auto w-full max-w-[380px] pt-16">
              {error ? <p className="mb-4 text-sm text-red-700">{error}</p> : null}
              {step === "signup" ? <AccountPreview kind="signup" onContinue={() => leaveAccount("signup")} onAlternate={() => setStep(switchAccount("signup"))} /> : null}
              {step === "signin" ? <AccountPreview kind="signin" onContinue={() => leaveAccount("signin")} onAlternate={() => setStep(switchAccount("signin"))} /> : null}
              {step === "verify" ? <AccountPreview kind="verify" onContinue={() => leaveAccount("verify")} onAlternate={() => setStep(switchAccount("verify"))} /> : null}
            </div>
          </div>
          <div className="min-h-[calc(100vh-24px)] max-md:hidden"><AuthCollage /></div>
        </div>
      ) : (
        <div className="flex min-h-full flex-col">
          <header className="sticky top-0 z-10 flex items-center justify-between gap-ws-9 bg-ws-static-background px-ws-12 py-ws-9">
            <p className="flex items-center gap-2.5 text-[16px] font-medium tracking-[-0.015em]"><ProductMark />Adkin</p>
            {flowIndex >= 0 ? (
              <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 max-md:hidden lg:hidden">
                <div className="flex w-[220px] flex-col items-center gap-ws-5">
                  <p className="typography-label-sm text-ws-static-subtle">Step {flowIndex + 1} of {flowSteps.length} · {flowSteps[flowIndex].label}</p>
                  <ProgressTracker className="w-full" activeStep={flowIndex} steps={flowSteps.map(() => ({}))} stepAriaLabel={(itemIndex) => flowSteps[itemIndex]?.label ?? `Step ${itemIndex + 1}`} />
                </div>
              </div>
            ) : null}
            <Button type="button" preset="border" variant="secondary" size="sm" onClick={onClose}>Browse the library</Button>
          </header>
          <div className="mx-auto flex w-full max-w-[1160px] flex-1 gap-ws-14 px-ws-12">
            {sideIndex >= 0 ? (
              <aside className="w-[200px] shrink-0 pt-[32px] max-lg:hidden" aria-label="Onboarding steps">
                <div className="sticky top-[88px]">
                  <ProgressStepper orientation="vertical" activeStep={sideIndex} steps={sideSteps.map((item) => ({ title: item.label }))} onStepChange={goToStep} />
                </div>
              </aside>
            ) : null}
            <main className="mx-auto flex w-full max-w-[640px] min-w-0 flex-1 flex-col pt-ws-14 pb-ws-14 md:pt-[72px]">
              <div ref={topRef} />
              <div key={step} className="onboarding-step" data-direction={direction}>
                {stepError}
                {stepContent}
              </div>
            </main>
            {sideIndex >= 0 ? <div className="w-[200px] shrink-0 max-lg:hidden" aria-hidden="true" /> : null}
          </div>
        </div>
      )}
    </div>
  );
}

/** Position in the whole flow, account screens first. */
function stepOrder(step: Step): number {
  return previewSteps.findIndex((item) => item.id === step);
}

function panelState(step: Step, id: Step): string {
  const order: Step[] = ["logo", "colors", "fonts", "buttons", "visual", "done"];
  const current = order.indexOf(step);
  const mine = order.indexOf(id);
  if (mine === current) return "Reviewing";
  if (mine >= 0 && current > mine) return "Set";
  if (mine === current + 1) return "Next";
  return "Waiting";
}

function KitPanel({ step, kit, found, website }: { step: Step; kit: BrandKit | null; found: Found; website: string }) {
  const host = (kit?.website || website).replace(/^https?:\/\//, "").replace(/\/$/, "");
  const waiting = !kit;
  const colors = kit?.colors ?? found.colors ?? [];
  const background = colors.find((color) => color.role === "background");
  const accents = colors.filter((color) => color.role !== "background");
  const page = background?.hex || "#08090a";
  const text = background?.textOn || "#f7f8f8";
  const cta = accents[0]?.hex || "#5e6ad2";
  const secondary = accents[1]?.hex || "#8a8f98";
  const link = accents[2]?.hex || text;
  return (
    <div className="flex h-full flex-col gap-3 rounded-2xl bg-[#f5f5f5] p-4">
      <div className="flex items-center justify-between px-1">
        <span className="text-[15px] font-medium">Brand kit</span>
        <span className="inline-flex h-[22px] items-center rounded-full bg-white px-2 text-xs text-[#737373] shadow-[inset_0_0_0_1px_#e5e5e5]">{waiting ? "Waiting for a source" : host || kit?.name}</span>
      </div>
      {waiting ? (
        <div className="grid min-h-[520px] flex-1 grid-cols-2 grid-rows-[150px_1fr_1fr] gap-3">
          <div className="col-span-2 flex flex-col gap-3 rounded-xl bg-white p-3.5 shadow-[0_0_0_1px_#ececec,0_1px_2px_#0a0a0a08]">
            <div className="flex justify-between text-[13.5px] font-medium"><span>Logo</span><span className="text-xs font-normal text-[#a3a3a3]">Waiting</span></div>
            <div className="grid flex-1 place-items-center rounded-[10px] text-xs text-[#a3a3a3] shadow-[inset_0_0_0_1px_#ececec]" style={{ background: "repeating-linear-gradient(135deg,#f3f3f3 0 1px,transparent 1px 7px),#fafafa" }}>Logo</div>
          </div>
          <div className="rounded-xl bg-white p-3.5 text-[13.5px] font-medium shadow-[0_0_0_1px_#ececec]">Colors<div className="mt-4 space-y-3 font-normal"><div className="text-xs text-[#a3a3a3]">Background</div><div className="text-xs text-[#a3a3a3]">Accent</div></div></div>
          <div className="rounded-xl bg-white p-3.5 shadow-[0_0_0_1px_#ececec]"><div className="flex justify-between text-[13.5px] font-medium"><span>Fonts</span><span className="text-xs font-normal text-[#a3a3a3]">Display and text</span></div><div className="mt-6 text-[56px] leading-none tracking-[-0.03em] text-[#e0e0e0]">Aa</div></div>
          <div className="rounded-xl bg-white p-3.5 shadow-[0_0_0_1px_#ececec]"><div className="text-[13.5px] font-medium">Buttons</div><div className="mt-8 flex justify-center gap-2"><span className="h-10 w-28 rounded-full border-[1.5px] border-dashed border-[#d9d9d9]" /><span className="h-10 w-20 rounded-[10px] border-[1.5px] border-dashed border-[#e5e5e5]" /></div></div>
          <div className="rounded-xl bg-white p-3.5 shadow-[0_0_0_1px_#ececec]"><div className="text-[13.5px] font-medium">Visual</div></div>
        </div>
      ) : (
        <div className="grid min-h-[520px] flex-1 grid-cols-3 gap-3">
          <div className="col-span-3 rounded-xl bg-white p-3.5 shadow-[0_0_0_1px_#ececec]">
            <div className="mb-3 flex justify-between text-[13.5px] font-medium"><span>Logo</span><span className="text-xs font-normal text-[#a3a3a3]">{kit.logo?.primary || kit.logo?.icon ? "Confirmed" : "Waiting"}</span></div>
            <div className="grid h-[84px] place-items-center rounded-[10px] text-2xl font-semibold tracking-[-0.03em]" style={{ background: page, color: text }}>{kit.name || "Logo"}</div>
          </div>
          <div className={`col-span-3 rounded-xl bg-white p-3.5 ${step === "colors" ? "shadow-[0_0_0_1.5px_#0a0a0a,0_4px_14px_#0a0a0a10]" : "shadow-[0_0_0_1px_#ececec]"}`}>
            <div className="mb-3 flex justify-between text-[13.5px] font-medium"><span>Colors</span><span className="text-xs font-normal text-[#a3a3a3]">{step === "colors" ? "Reviewing" : "Set"}</span></div>
            <div className="flex min-h-[220px] flex-col justify-between rounded-[10px] p-7" style={{ background: page, color: text }}>
              <div className="flex gap-1.5">{[page, cta, secondary, link].map((hex) => <i key={hex} className="size-[22px] rounded-md" style={{ background: hex, boxShadow: "inset 0 0 0 1px #ffffff26" }} />)}</div>
              <div>
                <p className="text-[34px] leading-[38px] font-medium tracking-[-0.03em]">Page text on<br />the background</p>
                <p className="mt-2.5 text-sm" style={{ color: secondary }}>Secondary text in {secondary}</p>
                <div className="mt-5 flex items-center gap-4">
                  <span className="inline-flex h-[34px] items-center rounded-lg px-3.5 text-[13px] font-medium text-white" style={{ background: cta }}>CTA in {cta}</span>
                  <span className="text-[13px] underline underline-offset-[3px]" style={{ color: link }}>Link in {link}</span>
                </div>
              </div>
            </div>
          </div>
          <div className="flex h-12 items-center justify-between rounded-xl bg-white px-3.5 text-[13.5px] font-medium shadow-[0_0_0_1px_#ececec]">Fonts<span className="text-xs font-normal text-[#a3a3a3]">{panelState(step, "fonts")}</span></div>
          <div className="flex h-12 items-center justify-between rounded-xl bg-white px-3.5 text-[13.5px] font-medium shadow-[0_0_0_1px_#ececec]">Buttons<span className="text-xs font-normal text-[#a3a3a3]">{panelState(step, "buttons")}</span></div>
          <div className="flex h-12 items-center justify-between rounded-xl bg-white px-3.5 text-[13.5px] font-medium shadow-[0_0_0_1px_#ececec]">Visual<span className="text-xs font-normal text-[#a3a3a3]">{panelState(step, "visual")}</span></div>
        </div>
      )}
    </div>
  );
}

function Mark() {
  return (
    <span className="grid size-12 place-items-center rounded-2xl bg-brand text-brand-foreground">
      <Hi icon={SparklesIcon} size={24} className="size-6" />
    </span>
  );
}

function SourceStep({
  website, figma, showFigma, busy, onWebsite, onFigma, onToggleFigma, onSubmit,
}: {
  website: string;
  figma: string;
  showFigma: boolean;
  busy: boolean;
  onWebsite: (value: string) => void;
  onFigma: (value: string) => void;
  onToggleFigma: () => void;
  onSubmit: () => void;
}) {
  return (
    <form onSubmit={(event) => { event.preventDefault(); onSubmit(); }}>
      <div className="flex flex-col items-center text-center">
        <h1 className="text-[40px] leading-[44px] font-medium tracking-[-0.025em]">Add your brand</h1>
        <p className="typography-body-md mt-ws-7 max-w-md text-ws-static-subtle">Paste your website. While Adkin reads what you sell, who buys it and how you look, you answer three quick questions.</p>
      </div>
      <div className="mt-ws-14 flex items-center gap-ws-5">
        <TextInput size="lg" className="min-w-0 flex-1">
          <TextInput.Prefix inner>
            <TextInput.Icon icon={hi(Globe02Icon)} />
          </TextInput.Prefix>
          <TextInput.Input aria-label="Website URL" value={website} onChange={(event: ChangeEvent<HTMLInputElement>) => onWebsite(event.target.value)} placeholder="https://linear.app" />
        </TextInput>
        <Button type="submit" size="lg" disabled={busy || (!website.trim() && !figma.trim())}>Read the site</Button>
      </div>
      {showFigma ? (
        <TextInput size="lg" className="mt-ws-7" aria-label="Figma link" value={figma} onChange={(event: ChangeEvent<HTMLInputElement>) => onFigma(event.target.value)} placeholder="Figma file link" />
      ) : (
        <Button type="button" size="sm" preset="border" variant="secondary" className="mt-ws-7" onClick={onToggleFigma}>Use a Figma file instead</Button>
      )}
    </form>
  );
}

function ReadingStep({ stage, seen, found, busy, error, onRetry }: { stage: string; seen: string[]; found: Found; busy: boolean; error: string | null; onRetry: () => void }) {
  const pieces = [
    { label: "Logo", ready: Boolean(found.logo?.primary || found.logo?.icon) },
    { label: "Colors", ready: Boolean(found.colors?.length) },
    { label: "Fonts", ready: Boolean(found.fonts?.length) },
    { label: "Buttons", ready: Boolean(found.buttons?.length) },
    { label: "Visual", ready: Boolean(found.visual?.references?.length) },
  ];
  const done = seen.filter((item) => item !== stage);
  return (
    <div className="flex flex-col items-center text-center">
      <StatusBadge color={error ? "negative" : busy ? "info" : "neutral"}>{error ? "Reading stopped" : busy ? "Reading" : "Paused"}</StatusBadge>
      <h1 className="mt-ws-9 text-[40px] leading-[44px] font-medium tracking-[-0.025em]">{error ? "We could not read the site" : stage}</h1>
      <p className="typography-body-md mt-ws-7 max-w-md text-ws-static-subtle">
        {error ? "Try the address again, or use another page of the site." : "This takes about a minute. What Adkin finds shows up below."}
      </p>
      {error ? <InlineAlert status="error" className="mt-ws-12 w-full text-left">{error}</InlineAlert> : null}
      <div className="mt-ws-14 w-full rounded-ws-container-lg bg-ws-static-container p-ws-9 text-left shadow-ws-controls-control">
        {found.visual?.references[0] ? (
          <img src={found.visual.references[0]} alt="" className="h-56 w-full rounded-ws-container-md object-cover object-top" />
        ) : (
          <div className="grid h-56 place-items-center rounded-ws-container-md bg-ws-static-background">
            <div className="w-2/3 space-y-ws-5">
              <div className="h-3 w-1/3 rounded-full bg-ws-static-container" />
              <div className="h-8 rounded-ws-container-sm bg-ws-static-container" />
              <div className="h-3 w-2/3 rounded-full bg-ws-static-container" />
            </div>
          </div>
        )}
        <div className="mt-ws-9 flex flex-wrap gap-ws-5">
          {pieces.map((piece) => (
            <StatusBadge key={piece.label} color={piece.ready ? "positive" : "neutral"} emphasis="low">{piece.label}</StatusBadge>
          ))}
        </div>
        {done.length ? (
          <ul className="typography-body-sm mt-ws-9 space-y-ws-3 text-ws-static-subtle">
            {done.map((item) => <li key={item}>{item}</li>)}
          </ul>
        ) : null}
      </div>
      {!busy ? <Button type="button" preset="border" variant="secondary" className="mt-ws-12" onClick={onRetry}>Try another site</Button> : null}
    </div>
  );
}

function StepFrame({ title, body, onBack, onNext, nextLabel }: { title: string; body: ReactNode; onBack: () => void; onNext: () => void; nextLabel: string }) {
  return (
    <div className="flex flex-col">
      <div className="flex flex-col items-center text-center">
        <h1 className="text-[40px] leading-[44px] font-medium tracking-[-0.025em]">{title}</h1>
      </div>
      <div className="mt-ws-14">{body}</div>
      <div className="mt-ws-14 flex items-center justify-between gap-ws-5 border-t border-ws-static-subtle pt-ws-12">
        <Button type="button" preset="border" variant="secondary" onClick={onBack}>Back</Button>
        <Button type="button" onClick={onNext}>{nextLabel}</Button>
      </div>
    </div>
  );
}

function LogoPreview({ url, large }: { url: string | null; large: boolean }) {
  const svg = url?.startsWith("data:image/svg+xml") ? decodeURIComponent(url.split(",").slice(1).join(",")) : "";
  const safe = svg.trim().startsWith("<svg") && !/<script/i.test(svg) ? svg : "";
  return (
    <div className={`flex items-center justify-center overflow-hidden rounded-2xl bg-neutral-200 text-neutral-950 ring-1 ring-foreground/10 ${large ? "h-44 w-full max-w-md [&_svg]:max-h-16" : "size-14 [&_svg]:max-h-8"} [&_svg]:w-auto`}>
      {safe ? <span dangerouslySetInnerHTML={{ __html: safe }} /> : url ? <img src={url} alt="" className={large ? "max-h-24 w-auto max-w-[240px] object-contain" : "size-8 object-contain"} /> : <span className="text-xs text-foreground/50">No logo</span>}
    </div>
  );
}

function LogoStep({ kit, setKit, onNext, onBack }: { kit: BrandKit; setKit: (kit: BrandKit) => void; onNext: () => void; onBack: () => void }) {
  const url = kit.logo.primary || kit.logo.icon;
  return (
    <StepFrame title="Does the logo look right?" nextLabel="Looks good" onBack={onBack} onNext={onNext} body={
      <div className="w-full">
        <LogoPreview url={url} large />
        {!url ? <p className="mt-3 text-sm text-foreground/60">No logo was found in the header. Upload one.</p> : null}
        <label className="mt-4 inline-flex h-10 cursor-pointer items-center rounded-full bg-white px-4 text-sm ring-1 ring-foreground/15">
          Upload another
          <input aria-label="Upload a logo" type="file" accept="image/*,.svg" className="sr-only" onChange={(event) => {
            const file = event.target.files?.[0];
            if (!file) return;
            const reader = new FileReader();
            reader.onload = () => { if (typeof reader.result === "string") setKit({ ...kit, logo: { ...(kit.logo || emptyLogo()), primary: reader.result } }); };
            reader.readAsDataURL(file);
          }} />
        </label>
      </div>
    } />
  );
}

function ColorsStep({ kit, setKit, onNext, onBack }: { kit: BrandKit; setKit: (kit: BrandKit) => void; onNext: () => void; onBack: () => void }) {
  const backgrounds = kit.colors.filter((color) => color.role === "background");
  const accents = kit.colors.filter((color) => color.role !== "background");
  function paint(index: number, hex: string) {
    setKit({ ...kit, colors: kit.colors.map((color, colorIndex) => colorIndex === index ? { ...color, hex } : color) });
  }
  function add(role: KitColor["role"]) {
    setKit({
      ...kit,
      colors: [...kit.colors, { hex: role === "background" ? "#f4f1ea" : "#111111", role, surface: role === "background" ? "light" : null, textOn: role === "background" ? "#1c1915" : null, usage: role === "background" ? "page" : "cta" }],
    });
  }
  return (
    <StepFrame title="Colors" nextLabel="Colors look right" onBack={onBack} onNext={onNext} body={
      <div className="w-full space-y-5 text-left">
        <ColorGroup title="Background" colors={backgrounds} all={kit.colors} onChange={paint} onAdd={() => add("background")} empty="No background color was readable. Add the page color." />
        <ColorGroup title="Accent" colors={accents} all={kit.colors} onChange={paint} onAdd={() => add("accent")} empty="No accent color was readable. Add the color used on buttons and links." />
      </div>
    } />
  );
}

function ColorGroup({ title, colors, all, onChange, onAdd, empty }: { title: string; colors: KitColor[]; all: KitColor[]; onChange: (index: number, hex: string) => void; onAdd: () => void; empty: string }) {
  return (
    <section className="mt-7">
      <h2 className="mb-2.5 text-sm font-medium">{title}</h2>
      {colors.length === 0 ? <p className="text-sm text-[#737373]">{empty}</p> : (
        <div className="overflow-hidden rounded-xl bg-white shadow-[0_0_0_1px_#ebebeb,0_1px_2px_#0a0a0a08]">
          {colors.map((color) => {
            const index = all.indexOf(color);
            return (
              <label key={`${color.role}-${color.usage}-${index}`} className="flex h-14 items-center gap-3 border-t border-[#f2f2f2] px-2.5 first:border-t-0">
                <span className="size-[34px] shrink-0 rounded-[9px] shadow-[inset_0_0_0_1px_#00000014]" style={{ background: color.hex }} />
                <input aria-label={`${title} ${color.usage}`} value={color.hex} onChange={(event) => onChange(index, event.target.value)} className="h-[30px] w-[84px] rounded-[7px] bg-white px-2 font-mono text-[13px] shadow-[inset_0_0_0_1px_#e5e5e5] outline-none" />
                <span className="w-[84px] text-[13px] font-medium">{color.usage}</span>
                <span className="flex-1 text-[13px] text-[#8a8a8a]">{color.textOn ? `text ${color.textOn}` : ""}</span>
                <Hi icon={ArrowDown01Icon} size={16} className="size-4 text-[#b5b5b5]" />
              </label>
            );
          })}
        </div>
      )}
      <button type="button" className="mt-2.5 inline-flex items-center gap-1.5 text-[13px] font-medium text-[#525252]" onClick={onAdd}>+ Add a {title.toLowerCase()} color</button>
    </section>
  );
}

function FontsStep({ kit, setKit, onNext, onBack }: { kit: BrandKit; setKit: (kit: BrandKit) => void; onNext: () => void; onBack: () => void }) {
  function ensure(role: KitFont["role"]): KitFont {
    return kit.fonts.find((font) => font.role === role) ?? { role, family: "", weight: role === "display" ? 560 : 400, sizePx: null, letterSpacing: null, source: "system", cssUrl: null };
  }
  function update(role: KitFont["role"], family: string) {
    const existing = kit.fonts.some((font) => font.role === role);
    const next = existing
      ? kit.fonts.map((font) => font.role === role ? { ...font, family } : font)
      : [...kit.fonts, { ...ensure(role), family }];
    setKit({ ...kit, fonts: next });
  }
  const display = ensure("display");
  const text = ensure("text");
  return (
    <StepFrame title="Type" nextLabel="Type looks right" onBack={onBack} onNext={onNext} body={
      <div className="w-full space-y-4 text-left">
        <FontField label="Display, for headlines" font={display} missing={!kit.fonts.some((font) => font.role === "display" && font.family)} onChange={(family) => update("display", family)} />
        <FontField label="Text, for everything under the headline" font={text} missing={!kit.fonts.some((font) => font.role === "text" && font.family)} onChange={(family) => update("text", family)} />
      </div>
    } />
  );
}

function FontField({ label, font, missing, onChange }: { label: string; font: KitFont; missing: boolean; onChange: (family: string) => void }) {
  return (
    <label className="block">
      <span className="text-sm font-medium">{label}</span>
      {missing ? <span className="mt-1 block text-sm text-foreground/60">No {font.role} font was readable. Type the family name.</span> : null}
      <input aria-label={label} value={font.family} onChange={(event) => onChange(event.target.value)} placeholder={font.role === "display" ? "Display family" : "Text family"} className="mt-2 h-12 w-full rounded-2xl border border-foreground/15 bg-white px-4 text-lg outline-none" style={{ fontFamily: font.family || "inherit" }} />
      <span className="mt-1 block text-xs text-foreground/50">{font.weight}{font.sizePx ? ` · ${Math.round(font.sizePx)}px` : ""} · {font.source}</span>
    </label>
  );
}

function ButtonsStep({ kit, setKit, onNext, onBack }: { kit: BrandKit; setKit: (kit: BrandKit) => void; onNext: () => void; onBack: () => void }) {
  function ensure(): KitButton[] {
    if (kit.buttons.length) return kit.buttons;
    return [{ role: "primary", shape: "rounded", radiusPx: 12, treatment: "fill", fill: "#111111", text: "#ffffff", border: null, padding: "10px 18px", casing: "title", hasIcon: false }];
  }
  function update(index: number, patch: Partial<KitButton>) {
    const buttons = ensure();
    setKit({ ...kit, buttons: buttons.map((button, buttonIndex) => buttonIndex === index ? { ...button, ...patch } : button) });
  }
  const buttons = kit.buttons.length ? kit.buttons : [];
  return (
    <StepFrame title="Buttons" nextLabel="Buttons look right" onBack={onBack} onNext={onNext} body={
      <div className="w-full space-y-5 text-left">
        {buttons.length === 0 ? <p className="text-sm text-foreground/60">No button style was readable. Set the primary button.</p> : null}
        {(buttons.length ? buttons : ensure()).map((button, index) => (
          <section key={`${button.role}-${index}`}>
            <p className="text-sm font-medium capitalize">{button.role}</p>
            <p className="text-xs text-foreground/50">{button.treatment}{button.casing ? ` · ${button.casing}` : ""}{button.hasIcon ? " · icon" : ""}</p>
            <span className="mt-3 inline-flex px-4 py-2 text-sm" style={{ borderRadius: button.shape === "pill" ? 999 : button.radiusPx, background: button.treatment === "fill" ? (button.fill || "#111") : "transparent", color: button.text, border: button.treatment === "outline" ? `1px solid ${button.border || button.text}` : undefined }}>{button.role === "primary" ? "Get started" : "Learn more"}</span>
            <div className="mt-3 flex flex-wrap gap-2">
              {([
                ["Round", { shape: "pill" as const, radiusPx: 999 }],
                ["Square", { shape: "square" as const, radiusPx: 0 }],
              ] as const).map(([label, patch]) => (
                <button key={label} type="button" data-on={button.shape === patch.shape} className="h-9 rounded-full bg-white px-3 text-sm ring-1 ring-foreground/15 data-[on=true]:bg-foreground data-[on=true]:text-background" onClick={() => update(index, patch)}>{label}</button>
              ))}
              <label className="flex items-center gap-2 text-sm">
                Radius
                <input aria-label={`${button.role} radius`} type="number" value={button.radiusPx} onChange={(event) => {
                  const radiusPx = Number(event.target.value);
                  update(index, { radiusPx, shape: shapeFromRadius(radiusPx) });
                }} className="h-9 w-20 rounded-full border border-foreground/15 bg-white px-3" />
              </label>
            </div>
          </section>
        ))}
      </div>
    } />
  );
}

function VisualStep({ kit, setKit, onNext, onBack }: { kit: BrandKit; setKit: (kit: BrandKit) => void; onNext: () => void; onBack: () => void }) {
  const visual = kit.visual || emptyVisual();
  return (
    <StepFrame title="Supporting visual" nextLabel="Visual looks right" onBack={onBack} onNext={onNext} body={
      <div className="w-full text-left">
        <p className="text-sm text-foreground/60">This is the style of the generated image. It is not placed in the ad as a file.</p>
        <select aria-label="Visual style" value={visual.kind} onChange={(event) => setKit({ ...kit, visual: { ...visual, kind: event.target.value as VisualStyle["kind"] } })} className="mt-3 h-11 w-full rounded-2xl border border-foreground/15 bg-white px-3">
          <option value="product-ui">Product UI</option>
          <option value="photography">Photography</option>
          <option value="illustration">Illustration</option>
          <option value="3d">3D</option>
          <option value="mixed">Mixed</option>
        </select>
        <textarea aria-label="Visual notes" value={visual.notes} onChange={(event) => setKit({ ...kit, visual: { ...visual, notes: event.target.value } })} className="mt-3 h-20 w-full rounded-2xl border border-foreground/15 bg-white px-3 py-2 text-sm" />
        {visual.references.length === 0 ? <p className="mt-3 text-sm text-foreground/60">No page image was captured. The style note above is what the image model will use.</p> : (
          <div className="mt-3 grid gap-2 sm:grid-cols-3">
            {visual.references.map((src, index) => <img key={index} src={src} alt="" className="h-28 w-full rounded-xl object-cover object-top ring-1 ring-foreground/10" />)}
          </div>
        )}
      </div>
    } />
  );
}

function DoneStep({ kit, onStart, onReread, onReview }: { kit: BrandKit; onStart: () => void; onReread: () => void; onReview: () => void }) {
  const fonts = Array.isArray(kit.fonts) ? kit.fonts : [];
  const buttons = Array.isArray(kit.buttons) ? kit.buttons : [];
  const colors = Array.isArray(kit.colors) ? kit.colors : [];
  const logo = kit.logo ?? emptyLogo();
  const display = fonts.find((font) => font.role === "display");
  const text = fonts.find((font) => font.role === "text");
  const button = buttons[0];
  return (
    <div className="mx-auto flex max-w-xl flex-col items-center text-center">
      <Mark />
      <h1 className="mt-ws-12 text-[40px] leading-[44px] font-medium tracking-[-0.025em]">{kit.name || "Your brand"} is ready</h1>
      <p className="typography-body-md mt-ws-7 text-ws-static-subtle">The composer can write in this kit.</p>
      <dl className="mt-ws-14 w-full space-y-2 text-left text-sm">
        <Summary term="Logo" value={logo.primary || logo.icon ? "Set" : "Missing"} />
        <div className="flex items-baseline justify-between gap-4 rounded-2xl bg-white px-4 py-3 ring-1 ring-foreground/10">
          <dt className="text-foreground/50">Colors</dt>
          <dd className="flex flex-wrap justify-end gap-x-3 gap-y-1 font-medium">
            {colors.length ? colors.map((color) => (
              <span key={`${color.role}-${color.usage}-${color.hex}`} className="inline-flex items-center gap-1">
                <span className="size-3 rounded-full ring-1 ring-foreground/15" style={{ background: color.hex }} />
                {color.hex}
              </span>
            )) : "Missing"}
          </dd>
        </div>
        <Summary term="Type" value={[display?.family, text?.family].filter(Boolean).join(" · ") || "Missing"} />
        <Summary term="Button" value={button ? `${button.shape} · ${button.radiusPx}px · ${button.treatment}` : "Missing"} />
        <Summary term="Visual" value={kit.visual?.kind || "Missing"} />
        <Summary term="Products" value={kit.business.products.length ? kit.business.products.map((item) => item.name).filter(Boolean).slice(0, 3).join(", ") : "Missing"} />
        <Summary term="Who buys" value={kit.business.buyers.map((item) => item.name).filter(Boolean).slice(0, 2).join("; ") || kit.audience || "Missing"} />
        <Summary term="Files" value={kit.business.assets.length || kit.business.figmaLinks.length ? `${kit.business.assets.length} ${kit.business.assets.length === 1 ? "file" : "files"}${kit.business.figmaLinks.length ? `, ${kit.business.figmaLinks.length} Figma ${kit.business.figmaLinks.length === 1 ? "link" : "links"}` : ""}${kit.business.manual ? ", manual read" : ""}` : "None"} />
        <Summary term="Competitors" value={kit.business.competitors.filter((item) => item.state === "confirmed").map((item) => item.name).slice(0, 4).join(", ") || "None confirmed"} />
      </dl>
      <Button type="button" className="mt-ws-12" onClick={onStart}>Start making ads</Button>
      <div className="mt-ws-7 flex gap-ws-5">
        <Button type="button" preset="ghost" variant="secondary" size="sm" onClick={onReview}>Review again</Button>
        <Button type="button" preset="ghost" variant="secondary" size="sm" onClick={onReread}>Read a different site</Button>
      </div>
    </div>
  );
}

function Summary({ term, value }: { term: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-4 rounded-2xl bg-white px-4 py-3 ring-1 ring-foreground/10">
      <dt className="text-foreground/50">{term}</dt>
      <dd className="truncate font-medium">{value}</dd>
    </div>
  );
}
