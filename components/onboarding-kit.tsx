"use client";

import { useCallback, useEffect, useRef, useState, type ChangeEvent, type ReactNode } from "react";
import { AppShell, Crumb } from "@/components/app-shell";
import type { AccountProfile } from "@/components/account-menu";
import { AccountPreview, AuthFooter } from "@/components/auth-screen";
import { AuthCollage } from "@/components/auth-collage";
import { ProductMark } from "@/components/product-mark";
import { Button, InlineAlert, StatusBadge, TextInput } from "@wideset/react";
import { brandSteps, continueAccount, nextBrandStep, previewSteps, previousBrandStep, switchAccount, type BrandStep } from "@/lib/onboarding-path";
import { AboutStep, AssetsStep, CompetitorsStep, ProfilePanel, type ReadingState } from "@/components/onboarding-business";
import { BrandBento, type Found } from "@/components/onboarding-bento";
import { Alert02Icon, Globe02Icon, Loading03Icon, PencilEdit02Icon, SparklesIcon, Tick02Icon } from "@hugeicons/core-free-icons";
import { Hi, hi } from "@/components/hugeicon";
import { coerceBrandKit, emptyBusiness, emptyLogo, type BrandKit, type BusinessProfile } from "@/lib/generate/types";

type Step = "signup" | "signin" | "verify" | BrandStep;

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
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [kit, setKit] = useState<BrandKit | null>(null);
  const [found, setFound] = useState<Found>({});
  const [question, setQuestion] = useState(0);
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
    setStage(website.trim() ? "Opening the homepage" : "Reading Figma styles");
    setQuestion(0);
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
          }
          if (event.found) setFound((current) => ({ ...current, ...event.found }));
          if (event.error) throw new Error(event.error);
          if (event.kit) ready = event.kit;
        }
      }
      if (!ready) throw new Error("The site did not return a brand kit.");
      const read = coerceBrandKit(ready) ?? ready;
      setKit(withAnswers(read, answersRef.current));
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
    if (step === "about") return;
    if (step === "done") {
      save();
      return;
    }
    if (!kit) return;
    const following = nextBrandStep(step);
    if (following) setStep(following);
  }
  nextRef.current = goNext;

  function goBack() {
    if (step === "signup" || step === "signin" || step === "verify") return;
    const previous = previousBrandStep(step);
    if (previous) setStep(previous);
  }

  /** Back to the address field to read another site. Answers to the questions are kept. */
  function changeSite() {
    setRevising(true);
    setKit(null);
    setFound({});
    setError(null);
    setStep("source");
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

  const reading: ReadingState = { host: hostOf(kit?.website || website), stage, busy, ready: Boolean(kit), error };
  const business = kit ? kit.business : answers;
  const account = step === "signup" || step === "signin" || step === "verify";

  const stepContent = (
    <>
      {step === "source" ? <SourceStep website={website} figma={figma} showFigma={showFigma} busy={busy} onWebsite={setWebsite} onFigma={setFigma} onToggleFigma={() => setShowFigma(true)} onSubmit={() => void crawl()} /> : null}
      {step === "about" ? <AboutStep business={business} index={question} onChange={setBusinessAnswers} onIndex={setQuestion} onBack={goBack} onDone={() => setStep("profile")} /> : null}
      {step === "profile" ? <BrandBento kit={kit} found={found} reading={reading} website={website} onChange={setKit} onBack={() => { setQuestion(2); setStep("about"); }} onNext={() => setStep("assets")} onRetry={changeSite} /> : null}
      {kit && step === "assets" ? <AssetsStep kit={kit} onChange={updateKit} onBack={goBack} onNext={() => setStep("competitors")} /> : null}
      {kit && step === "competitors" ? <CompetitorsStep kit={kit} onChange={updateKit} onBack={goBack} onNext={() => setStep("done")} /> : null}
      {kit && step === "done" ? <DoneStep kit={kit} onStart={save} onReread={changeSite} onReview={() => setStep("profile")} /> : null}
    </>
  );
  const stepError = error && step !== "about" && step !== "profile" ? <InlineAlert status="error" className="mb-ws-12">{error}</InlineAlert> : null;
  const mainWidth = step === "profile" ? "max-w-[1080px]" : step === "assets" ? "max-w-[880px]" : step === "about" ? "max-w-[720px]" : "max-w-[640px]";
  const showSite = step !== "source" && Boolean(website.trim() || kit);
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
        {step === "profile" || step === "assets" ? (
          <div className={`mx-auto w-full ${mainWidth} px-ws-12 pt-ws-14 pb-ws-14`}>
            {stepError}
            {stepContent}
          </div>
        ) : (
          <div className="grid min-h-[calc(100vh-84px)] gap-10 px-8 pt-8 pb-8 lg:grid-cols-[minmax(0,1fr)_560px] lg:px-16">
            <div className="max-w-[540px] pt-6">
              {stepError}
              {stepContent}
            </div>
            {BUSINESS_STEPS.includes(step) ? <ProfilePanel kit={kit} business={business} reading={reading} /> : <KitPanel kit={kit} found={found} website={website} />}
          </div>
        )}
      </AppShell>
    );
  }

  return (
    <div className="fixed inset-0 z-50 overflow-auto bg-ws-static-background text-ws-static-strong" role="dialog" aria-label="Brand kit onboarding" data-onboarding-step={step}>
      {account ? (
        <div className="grid min-h-full grid-cols-1 md:grid-cols-2 md:p-3 xl:grid-cols-[1fr_820px]">
          <div className="flex min-h-screen flex-col px-7 py-5 md:min-h-[calc(100vh-24px)]">
            <p className="flex items-center gap-2.5 text-[16px] font-medium tracking-[-0.015em]"><ProductMark />Adkin</p>
            <div className="mx-auto my-auto w-full max-w-[380px] py-16">
              {error ? <p className="mb-4 text-sm text-red-700">{error}</p> : null}
              {step === "signup" ? <AccountPreview kind="signup" onContinue={() => leaveAccount("signup")} onAlternate={() => setStep(switchAccount("signup"))} /> : null}
              {step === "signin" ? <AccountPreview kind="signin" onContinue={() => leaveAccount("signin")} onAlternate={() => setStep(switchAccount("signin"))} /> : null}
              {step === "verify" ? <AccountPreview kind="verify" onContinue={() => leaveAccount("verify")} onAlternate={() => setStep(switchAccount("verify"))} /> : null}
            </div>
            <AuthFooter newTab />
          </div>
          <div className="min-h-[calc(100vh-24px)] max-md:hidden"><AuthCollage /></div>
        </div>
      ) : (
        <div className="flex min-h-full flex-col">
          <header className="sticky top-0 z-10 flex items-center justify-between gap-ws-9 bg-ws-static-background px-ws-12 py-ws-9">
            <p className="flex items-center gap-2.5 text-[16px] font-medium tracking-[-0.015em]"><ProductMark />Adkin</p>
            {showSite ? (
              <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 max-md:hidden">
                <SiteBar reading={reading} kit={kit} onDetails={() => setStep("profile")} onChange={changeSite} />
              </div>
            ) : null}
            <Button type="button" preset="border" variant="secondary" size="sm" onClick={onClose}>Browse the library</Button>
          </header>
          {showSite ? <div className="md:hidden"><div className="flex justify-center px-ws-12"><SiteBar reading={reading} kit={kit} onDetails={() => setStep("profile")} onChange={changeSite} /></div></div> : null}
          <main className={`mx-auto flex w-full ${mainWidth} min-w-0 flex-1 flex-col px-ws-12 pt-ws-14 pb-ws-14 md:pt-[72px]`}>
            <div ref={topRef} />
            <div key={step} className="onboarding-step" data-direction={direction}>
              {stepError}
              {stepContent}
            </div>
          </main>
        </div>
      )}
    </div>
  );
}

/** Position in the whole flow, account screens first. */
function stepOrder(step: Step): number {
  return previewSteps.findIndex((item) => item.id === step);
}

function KitPanel({ kit, found, website }: { kit: BrandKit | null; found: Found; website: string }) {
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
          <div className={`col-span-3 rounded-xl bg-white p-3.5 shadow-[0_0_0_1px_#ececec]`}>
            <div className="mb-3 flex justify-between text-[13.5px] font-medium"><span>Colors</span><span className="text-xs font-normal text-[#a3a3a3]">Set</span></div>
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
          <div className="flex h-12 items-center justify-between rounded-xl bg-white px-3.5 text-[13.5px] font-medium shadow-[0_0_0_1px_#ececec]">Fonts<span className="text-xs font-normal text-[#a3a3a3]">Set</span></div>
          <div className="flex h-12 items-center justify-between rounded-xl bg-white px-3.5 text-[13.5px] font-medium shadow-[0_0_0_1px_#ececec]">Buttons<span className="text-xs font-normal text-[#a3a3a3]">Set</span></div>
          <div className="flex h-12 items-center justify-between rounded-xl bg-white px-3.5 text-[13.5px] font-medium shadow-[0_0_0_1px_#ececec]">Visual<span className="text-xs font-normal text-[#a3a3a3]">Set</span></div>
        </div>
      )}
    </div>
  );
}

const DoneIcon = hi(Tick02Icon);
const BusyIcon = hi(Loading03Icon);
const FailIcon = hi(Alert02Icon);
const ChangeIcon = hi(PencilEdit02Icon);

/** The site being read, always in view: what was found so far, the full read-out, and a way to switch sites. */
function SiteBar({ reading, kit, onDetails, onChange }: { reading: ReadingState; kit: BrandKit | null; onDetails: () => void; onChange: () => void }) {
  const failed = Boolean(reading.error) && !reading.busy && !kit;
  const Icon = kit ? DoneIcon : failed ? FailIcon : BusyIcon;
  const products = kit?.business.products.length ?? 0;
  const detail = kit
    ? [kit.pages.length ? `${kit.pages.length} ${kit.pages.length === 1 ? "page" : "pages"}` : null, products ? `${products} ${products === 1 ? "product" : "products"}` : null].filter(Boolean).join(" · ") || "Read"
    : failed ? "Could not read it" : reading.stage;
  return (
    <div className="flex items-center gap-ws-5 rounded-full border border-ws-static-subtle bg-ws-static-container py-ws-3 pr-ws-3 pl-ws-9">
      <Icon className={`size-4 shrink-0 ${kit ? "" : failed ? "text-ws-static-subtle" : "motion-safe:animate-spin text-ws-static-subtle"}`} />
      <div className="min-w-0 max-w-[220px] leading-tight">
        <p className="typography-label-sm truncate">{reading.host || kit?.name}</p>
        <p className="typography-body-sm truncate text-ws-static-subtle" aria-live="polite">{detail}</p>
      </div>
      <Button type="button" preset="ghost" variant="secondary" size="sm" disabled={!kit} onClick={onDetails}>Details</Button>
      <Button type="button" preset="ghost" variant="secondary" size="sm" onClick={onChange}>
        <Button.Icon icon={ChangeIcon} />
        Change
      </Button>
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
