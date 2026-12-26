"use client";

import { useCallback, useEffect, useRef, useState, type ChangeEvent, type ReactNode } from "react";
import { useClerk, useUser } from "@clerk/nextjs";
import { AccountPreview, AuthFrame, AuthSwitch } from "@/components/auth-screen";
import { ProductMark } from "@/components/product-mark";
import { Button, DropdownMenu, IconButton, InlineAlert, LinkButton, StatusBadge, TextInput } from "@wideset/react";
import { brandSteps, continueAccount, nextBrandStep, previewSteps, previousBrandStep, switchAccount, type BrandStep } from "@/lib/onboarding-path";
import { AboutStep, AssetsStep, CompetitorsStep, Heading, type ReadingState } from "@/components/onboarding-business";
import { Confetti, FlowDots, FoldersDrawing, GoalsDrawing, OnboardingSplit, OrbitDrawing, PlatformsDrawing, ScanDrawing, SellsToDrawing } from "@/components/onboarding-stage";
import { AnswerRows, BrandBento, answerRows, type Found } from "@/components/onboarding-bento";
import { Alert02Icon, FigmaIcon, Globe02Icon, Loading03Icon, MoreHorizontalIcon, PencilEdit02Icon, Tick02Icon } from "@hugeicons/core-free-icons";
import { Hi, hi } from "@/components/hugeicon";
import { keepKit } from "@/lib/generate/stored-kit";
import { coerceBrandKit, emptyBusiness, emptyLogo, type BrandKit, type BusinessProfile } from "@/lib/generate/types";

type Step = "signup" | "signin" | "verify" | BrandStep;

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
  onClose,
  onSaved,
}: {
  open: boolean;
  preview?: boolean;
  savedKit?: BrandKit | null;
  kitReady?: boolean;
  clerk?: boolean;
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
      keepKit(next);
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

  const flowAt = step === "source" ? 0 : step === "about" ? 1 + question : step === "profile" ? 4 : step === "assets" ? 5 : step === "competitors" ? 6 : -1;
  const dots = flowAt >= 0 ? <FlowDots count={7} at={flowAt} /> : null;
  const panel = step === "source" ? <ScanDrawing />
    : step === "about" ? (question === 0 ? <GoalsDrawing goals={business.goals} /> : question === 1 ? <PlatformsDrawing platforms={business.platforms} /> : <SellsToDrawing sellsTo={business.sellsTo} />)
    : step === "assets" ? <FoldersDrawing assets={kit?.business.assets ?? []} links={kit?.business.adLinks ?? []} />
    : step === "competitors" ? <OrbitDrawing competitors={kit?.business.competitors ?? []} logo={kit?.logo?.icon || kit?.logo?.primary} />
    : null;

  const stepContent = (
    <>
      {step === "source" ? <SourceStep website={website} figma={figma} showFigma={showFigma} busy={busy} onWebsite={setWebsite} onFigma={setFigma} onToggleFigma={() => setShowFigma(true)} onSubmit={() => void crawl()} /> : null}
      {step === "about" ? <AboutStep business={business} index={question} onChange={setBusinessAnswers} onIndex={setQuestion} onBack={goBack} onDone={() => setStep("profile")} /> : null}
      {step === "profile" ? <BrandBento kit={kit} found={found} reading={reading} website={website} business={business} progress={dots} onChange={setKit} onBack={() => { setQuestion(2); setStep("about"); }} onNext={() => setStep("assets")} onRetry={changeSite} /> : null}
      {kit && step === "assets" ? <AssetsStep kit={kit} onChange={updateKit} onBack={goBack} onNext={() => setStep("competitors")} /> : null}
      {kit && step === "competitors" ? <CompetitorsStep kit={kit} onChange={updateKit} onBack={goBack} onNext={() => setStep("done")} /> : null}
      {kit && step === "done" ? <DoneStep kit={kit} onStart={save} onReview={() => setStep("profile")} /> : null}
    </>
  );
  const stepError = error && step !== "about" && step !== "profile" ? <InlineAlert status="error" className="mb-ws-12">{error}</InlineAlert> : null;
  const showSite = step !== "source" && Boolean(website.trim() || kit);
  return (
    <div className={`adkin-flow fixed inset-0 z-50 overflow-auto ${account ? "bg-ws-static-background" : "bg-ws-static-container"} text-ws-static-strong`} role="dialog" aria-label="Brand kit onboarding" data-onboarding-step={step}>
      {account ? (
        <AuthFrame
          aside={step === "signup" ? <AuthSwitch prompt="Already have an account?" label="Sign in" onClick={() => setStep("signin")} />
            : step === "signin" ? <AuthSwitch prompt="New to Adkin?" label="Create an account" onClick={() => setStep("signup")} />
            : null}
        >
          {error ? <InlineAlert status="error" className="mb-ws-9">{error}</InlineAlert> : null}
          {step === "signup" ? <AccountPreview kind="signup" onContinue={() => leaveAccount("signup")} onAlternate={() => setStep(switchAccount("signup"))} /> : null}
          {step === "signin" ? <AccountPreview kind="signin" onContinue={() => leaveAccount("signin")} onAlternate={() => setStep(switchAccount("signin"))} /> : null}
          {step === "verify" ? <AccountPreview kind="verify" onContinue={() => leaveAccount("verify")} onAlternate={() => setStep(switchAccount("verify"))} /> : null}
        </AuthFrame>
      ) : (
        <div className="flex min-h-full flex-col">
          <header className="flex h-[64px] shrink-0 items-center justify-between gap-ws-9 border-b border-ws-static-subtle px-ws-14">
            <p className="flex items-center gap-[10px] text-[16px] leading-[24px] font-semibold tracking-[-0.24px]"><ProductMark />Adkin</p>
            <div className="flex items-center gap-ws-7">
            {clerk ? <SignedInEmail /> : null}
            <DropdownMenu>
              <DropdownMenu.Trigger asChild>
                <IconButton type="button" icon={MoreIcon} aria-label="Setup options" size="sm" preset="border" variant="secondary" className="rounded-ws-control-full" />
              </DropdownMenu.Trigger>
              <DropdownMenu.Content align="end">
                {showSite ? <DropdownMenu.Item onSelect={changeSite}>Read a different site</DropdownMenu.Item> : null}
                <DropdownMenu.Item onSelect={onClose}>Leave setup</DropdownMenu.Item>
                {clerk ? <SignOutItem /> : null}
              </DropdownMenu.Content>
            </DropdownMenu>
            </div>
          </header>
          <div ref={topRef} />
          {step === "profile" ? (
            <div key={step} className="onboarding-step flex flex-1 flex-col" data-direction={direction}>{stepContent}</div>
          ) : step === "done" ? (
            /* Figma 14: the end of setup stands alone in the middle, confetti all around it. */
            <main className="relative z-[1] flex flex-1 items-center justify-center px-ws-12 py-ws-14">
              <div key={step} className="onboarding-step w-full max-w-[400px]" data-direction={direction}>
                {stepError}
                {stepContent}
              </div>
            </main>
          ) : (
            <OnboardingSplit panel={panel}>
              <div key={step} className="onboarding-step" data-direction={direction}>
                {dots}
                {stepError}
                {stepContent}
              </div>
            </OnboardingSplit>
          )}
          {step === "done" ? <Confetti /> : null}
        </div>
      )}
    </div>
  );
}

/** The signed-in address, quiet, next to the setup menu. Only rendered under Clerk's provider. */
function SignedInEmail() {
  const { user } = useUser();
  const email = user?.primaryEmailAddress?.emailAddress;
  return email ? <span className="typography-body-sm truncate text-ws-static-subtle max-sm:hidden">{email}</span> : null;
}

/** Sign out from inside setup. Only rendered under Clerk's provider. */
function SignOutItem() {
  const { signOut } = useClerk();
  return (
    <>
      <DropdownMenu.Separator />
      <DropdownMenu.Item onSelect={() => void signOut({ redirectUrl: "/sign-in" })}>Sign out</DropdownMenu.Item>
    </>
  );
}

/** Position in the whole flow, account screens first. */
function stepOrder(step: Step): number {
  return previewSteps.findIndex((item) => item.id === step);
}

const DoneIcon = hi(Tick02Icon);
const BusyIcon = hi(Loading03Icon);
const FailIcon = hi(Alert02Icon);
const ChangeIcon = hi(PencilEdit02Icon);
const MoreIcon = hi(MoreHorizontalIcon);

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
      <Heading title="Add your brand" body="Paste your website. Adkin reads what you sell, who buys it and how you look. Then three quick questions." />
      <label htmlFor="brand-website" className="typography-label-sm mt-ws-12 block">Website</label>
      <TextInput size="lg" className="mt-ws-5">
        <TextInput.Prefix inner>
          <TextInput.Icon icon={hi(Globe02Icon)} />
        </TextInput.Prefix>
        <TextInput.Input id="brand-website" value={website} onChange={(event: ChangeEvent<HTMLInputElement>) => onWebsite(event.target.value)} placeholder="https://www.linear.app" />
      </TextInput>
      {showFigma ? (
        <>
          <label htmlFor="brand-figma" className="typography-label-sm mt-ws-9 block">Figma file</label>
          <TextInput id="brand-figma" size="lg" className="mt-ws-5" value={figma} onChange={(event: ChangeEvent<HTMLInputElement>) => onFigma(event.target.value)} placeholder="https://figma.com/design/…" />
        </>
      ) : null}
      <Button type="submit" size="lg" className="mt-ws-9 w-full rounded-ws-control-full" disabled={busy || (!website.trim() && !figma.trim())}>Read the site</Button>
      {showFigma ? null : (
        <div className="mt-ws-7 flex justify-center">
          <LinkButton asChild underlined>
            <button type="button" onClick={onToggleFigma} className="inline-flex items-center gap-ws-3">
              <Hi icon={FigmaIcon} size={14} />
              Use a Figma file instead
            </button>
          </LinkButton>
        </div>
      )}
    </form>
  );
}

function DoneStep({ kit, onStart, onReview }: { kit: BrandKit; onStart: () => void; onReview: () => void }) {
  const files = kit.business.assets.length + kit.business.adLinks.length;
  const rules = kit.business.notes.split("\n").filter((line) => line.trim()).length;
  const confirmed = kit.business.competitors.filter((item) => item.state === "confirmed").length;
  return (
    <div className="flex flex-col text-center">
      <span className="mx-auto mb-[20px] grid size-[40px] place-items-center rounded-full bg-ws-dynamic-primary-default text-ws-dynamic-on-primary-default"><Hi icon={Tick02Icon} size={18} /></span>
      <Heading title={`${kit.name || "Your brand"} is ready`} body="Your brand, goal and rules are set. Every ad starts from here." />
      <div className="mt-[28px]">
        <AnswerRows rows={[
          ...answerRows(kit.business),
          ["Brand files", [files ? `${files} ${files === 1 ? "file" : "files"}` : "", rules ? `${rules} ${rules === 1 ? "rule" : "rules"}` : ""].filter(Boolean).join(", ") || "None"],
          ["Competitors", confirmed ? String(confirmed) : "None"],
          ["Customer quotes", kit.quotes?.length ? `${kit.quotes.length} from the website` : "None"],
        ]} />
      </div>
      <Button type="button" size="lg" className="mt-[28px] w-full rounded-ws-control-full" onClick={onStart}>Start making ads</Button>
      <Button type="button" size="lg" preset="border" variant="secondary" className="mt-[12px] w-full rounded-ws-control-full" onClick={onReview}>Review again</Button>
    </div>
  );
}
