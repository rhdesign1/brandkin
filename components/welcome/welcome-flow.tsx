"use client";

import { useCallback, useEffect, useRef, useState, type ChangeEvent, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { useClerk, useUser } from "@clerk/nextjs";
import { Button, DropdownMenu, IconButton, InlineAlert, LinkButton, TextInput } from "@wideset/react";
import { Alert02Icon, ArrowRight02Icon, FigmaIcon, Globe02Icon, Loading03Icon, MoreHorizontalIcon, Tick02Icon } from "@hugeicons/core-free-icons";
import { Hi, hi } from "@/components/hugeicon";
import { ProductMark } from "@/components/product-mark";
import { AboutStep, AssetsStep, CompetitorsStep, Footer, type ReadingState } from "@/components/onboarding-business";
import { AnswerRows, BrandCard, EditPanel, answerRows, type Found, type Panel } from "@/components/onboarding-bento";
import { keepKit } from "@/lib/generate/stored-kit";
import { coerceBrandKit, emptyBusiness, type BrandKit, type BusinessProfile } from "@/lib/generate/types";
import { brandSteps, nextBrandStep, previousBrandStep, type BrandStep } from "@/lib/onboarding-path";

/*
 * The new setup, beside the one in use: one centred column on a quiet page, no drawings. Reading the site is the heart
 * of it, so the site being read stays in view on every step and the brand fills in as it is found. The steps and what
 * they save are the same as in the setup in use; only how it looks is new. Sign-in and sign-up are not part of it.
 */

const MoreIcon = hi(MoreHorizontalIcon);
const GoIcon = hi(ArrowRight02Icon);
const GlobeIcon = hi(Globe02Icon);

/** What the reader does, in the order it does it. The last one ends when the brand arrives. */
const STAGES = ["Opening the homepage", "Reading color, type, and the logo", "Photographing the page", "Opening pricing and product pages", "Working out what you sell and to whom"];

function hostOf(url: string): string {
  return url.trim().replace(/^https?:\/\//, "").replace(/^www\./, "").replace(/\/.*$/, "");
}

/** Keep what the person answered while the site was read; take the rest from the reading. */
function withAnswers(kit: BrandKit, answers: BusinessProfile): BrandKit {
  return { ...kit, business: { ...kit.business, goals: answers.goals, platforms: answers.platforms, sellsTo: answers.sellsTo ?? kit.business.sellsTo } };
}

export function WelcomeFlow({ preview = false, clerk = false }: { preview?: boolean; clerk?: boolean }) {
  const router = useRouter();
  const [step, setStep] = useState<BrandStep>("source");
  const [website, setWebsite] = useState("");
  const [figma, setFigma] = useState("");
  const [showFigma, setShowFigma] = useState(false);
  const [stage, setStage] = useState(STAGES[0]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [kit, setKit] = useState<BrandKit | null>(null);
  const [found, setFound] = useState<Found>({});
  const [question, setQuestion] = useState(0);
  const [answers, setAnswers] = useState<BusinessProfile>(emptyBusiness);
  const [panel, setPanel] = useState<Panel | null>(null);
  const answersRef = useRef(answers);
  answersRef.current = answers;
  const rootRef = useRef<HTMLDivElement>(null);

  // A new step starts at its top.
  useEffect(() => { rootRef.current?.scrollTo(0, 0); }, [step]);

  async function read() {
    if (!website.trim() && !figma.trim()) return;
    setBusy(true);
    setError(null);
    setFound({});
    setKit(null);
    setStage(website.trim() ? STAGES[0] : "Reading Figma styles");
    setQuestion(0);
    setStep("about");
    try {
      const response = await fetch("/api/generate/kit", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ website, figmaUrl: figma || null, preview: preview || undefined }) });
      if (!response.ok || !response.body) {
        const payload = await response.json().catch(() => ({})) as { error?: string };
        throw new Error(payload.error || "The site could not be opened.");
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
          if (event.stage) setStage(event.stage);
          if (event.found) setFound((current) => ({ ...current, ...event.found }));
          if (event.error) throw new Error(event.error);
          if (event.kit) ready = event.kit;
        }
      }
      if (!ready) throw new Error("The site did not return a brand.");
      setKit(withAnswers(coerceBrandKit(ready) ?? ready, answersRef.current));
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
      void fetch("/api/generate/kit", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ kit: next }) }).catch(() => undefined);
    }
    router.push("/");
  }

  /** Back to the address field to read another site. Answers to the questions are kept. */
  function changeSite() {
    setKit(null);
    setFound({});
    setError(null);
    setStep("source");
  }

  function setBusinessAnswers(next: BusinessProfile) {
    setAnswers(next);
    setKit((current) => (current ? withAnswers(current, next) : current));
  }

  const updateKit = useCallback((update: (kit: BrandKit) => BrandKit) => { setKit((current) => (current ? update(current) : current)); }, []);
  const goBack = () => { const previous = previousBrandStep(step); if (previous) setStep(previous); };
  const goNext = () => { const following = nextBrandStep(step); if (following) setStep(following); };

  const reading: ReadingState = { host: hostOf(kit?.website || website), stage, busy, ready: Boolean(kit), error };
  const business = kit ? kit.business : answers;
  const failed = !kit && Boolean(error) && !busy;
  const name = kit?.name || found.name || reading.host || "your brand";
  const strip = step === "source" ? null : <ReadStrip reading={reading} kit={kit} found={found} onChange={changeSite} />;

  return (
    <div ref={rootRef} className="adkin-flow welcome fixed inset-0 z-50 overflow-auto" role="dialog" aria-label="Set up your brand" data-step={step}>
      <div className="welcome-frame">
        <header className="welcome-bar">
          <p className="flex items-center gap-[10px] text-[16px] leading-[24px] font-semibold tracking-[-0.24px]"><ProductMark />Adkin</p>
          <ol className="welcome-steps" aria-label="Setup steps">
            {brandSteps.filter((item) => item.id !== "done").map((item) => (
              <li key={item.id} aria-current={item.id === step ? "step" : undefined} data-done={brandSteps.findIndex((other) => other.id === item.id) < brandSteps.findIndex((other) => other.id === step) || undefined}>{STEP_NAME[item.id]}</li>
            ))}
          </ol>
          <div className="flex items-center gap-ws-7">
            {clerk ? <SignedInEmail /> : null}
            <DropdownMenu>
              <DropdownMenu.Trigger asChild>
                <IconButton type="button" icon={MoreIcon} aria-label="Setup options" size="sm" preset="border" variant="secondary" className="rounded-ws-control-full" />
              </DropdownMenu.Trigger>
              <DropdownMenu.Content align="end">
                {step !== "source" ? <DropdownMenu.Item onSelect={changeSite}>Read a different site</DropdownMenu.Item> : null}
                <DropdownMenu.Item onSelect={() => router.push("/")}>Leave setup</DropdownMenu.Item>
                {clerk ? <SignOutItem /> : null}
              </DropdownMenu.Content>
            </DropdownMenu>
          </div>
        </header>

        <main key={step} className="welcome-main" data-wide={step === "profile" || undefined}>
          {step === "source" ? (
            <SourceStep website={website} figma={figma} showFigma={showFigma} busy={busy} error={error} onWebsite={setWebsite} onFigma={setFigma} onToggleFigma={() => setShowFigma(true)} onSubmit={() => void read()} />
          ) : null}

          {step === "about" ? (
            <div className="welcome-column">
              {strip}
              <div className="welcome-card">
                <AboutStep business={business} index={question} onChange={setBusinessAnswers} onIndex={setQuestion} onBack={goBack} onDone={() => setStep("profile")} />
              </div>
            </div>
          ) : null}

          {step === "profile" ? (
            <div className="welcome-column" data-wide>
              <Title
                title={failed ? "We could not read the site" : kit ? `Here's ${name}, as we read it` : `Reading ${reading.host || "your site"}`}
                body={failed ? "Try the address again, or another page of the site." : kit ? "Check it and fix anything that's off. Every ad is made from this." : "About half a minute. Your brand fills in as it is found."}
              />
              {failed ? <InlineAlert status="error" persistent message={error ?? "Could not read the site."} /> : null}
              {kit ? null : failed ? null : <ReadStrip reading={reading} kit={kit} found={found} onChange={changeSite} />}
              {failed ? null : <div className="welcome-brand"><BrandCard kit={kit} found={found} website={website} onEdit={kit ? setPanel : undefined} /></div>}
              {kit ? <div className="welcome-answers"><AnswerRows rows={answerRows(business)} /></div> : null}
              <div className="welcome-actions">
                <Footer onBack={() => { setQuestion(2); setStep("about"); }} onNext={failed ? changeSite : goNext} nextLabel={failed ? "Try another site" : kit ? "Looks right" : "Continue"} nextDisabled={!kit && !failed} />
              </div>
              {kit ? <EditPanel panel={panel} kit={kit} onChange={setKit} onClose={() => setPanel(null)} /> : null}
            </div>
          ) : null}

          {kit && step === "assets" ? <div className="welcome-column">{strip}<div className="welcome-card"><AssetsStep kit={kit} onChange={updateKit} onBack={goBack} onNext={goNext} /></div></div> : null}
          {kit && step === "competitors" ? <div className="welcome-column">{strip}<div className="welcome-card"><CompetitorsStep kit={kit} onChange={updateKit} onBack={goBack} onNext={goNext} /></div></div> : null}

          {kit && step === "done" ? (
            <div className="welcome-column text-center">
              <span className="mx-auto grid size-[44px] place-items-center rounded-full bg-[#1c1917] text-white"><Hi icon={Tick02Icon} size={20} /></span>
              <Title title={`${kit.name || "Your brand"} is ready`} body="Your brand, goal and rules are set. Every ad starts from here." />
              <div className="text-left"><AnswerRows rows={doneRows(kit)} /></div>
              <div className="flex flex-wrap justify-center gap-ws-7">
                <Button type="button" size="lg" className="rounded-ws-control-full" onClick={save}>Start making ads<Button.Icon icon={GoIcon} /></Button>
                <Button type="button" size="lg" preset="border" variant="secondary" className="rounded-ws-control-full" onClick={() => setStep("profile")}>Review again</Button>
              </div>
            </div>
          ) : null}
        </main>
      </div>
    </div>
  );
}

const STEP_NAME: Record<BrandStep, string> = { source: "Website", about: "Questions", profile: "Brand", assets: "Files", competitors: "Competitors", done: "Done" };

function doneRows(kit: BrandKit): [string, string][] {
  const files = kit.business.assets.length + kit.business.adLinks.length;
  const rules = kit.business.notes.split("\n").filter((line) => line.trim()).length;
  const confirmed = kit.business.competitors.filter((item) => item.state === "confirmed").length;
  return [
    ...answerRows(kit.business),
    ["Brand files", [files ? `${files} ${files === 1 ? "file" : "files"}` : "", rules ? `${rules} ${rules === 1 ? "rule" : "rules"}` : ""].filter(Boolean).join(", ") || "None"],
    ["Competitors", confirmed ? String(confirmed) : "None"],
    ["Customer quotes", kit.quotes?.length ? `${kit.quotes.length} from the website` : "None"],
  ];
}

/** A step's heading: large, light and tight, with one quiet line under it. */
function Title({ title, body }: { title: string; body?: string }) {
  return (
    <div className="welcome-title">
      <h1>{title}</h1>
      {body ? <p>{body}</p> : null}
    </div>
  );
}

const READS = [
  { title: "What you sell", body: "Products, prices and the buyers they are for." },
  { title: "How you look", body: "Logo, colours, type and the pictures on your site." },
  { title: "What you can prove", body: "Numbers and customer quotes, word for word." },
];

function SourceStep({ website, figma, showFigma, busy, error, onWebsite, onFigma, onToggleFigma, onSubmit }: {
  website: string; figma: string; showFigma: boolean; busy: boolean; error: string | null;
  onWebsite: (value: string) => void; onFigma: (value: string) => void; onToggleFigma: () => void; onSubmit: () => void;
}) {
  return (
    <form className="welcome-hero" onSubmit={(event) => { event.preventDefault(); onSubmit(); }}>
      <p className="welcome-eyebrow">Set up your brand</p>
      <Title title="Start with your website." body="Adkin reads what you sell, who buys it and how you look. Every ad is made from that." />
      {error ? <InlineAlert status="error" persistent message={error} className="mx-auto max-w-[560px] text-left" /> : null}
      <div className="welcome-url">
        <label htmlFor="welcome-website" className="sr-only">Website</label>
        <TextInput size="lg" className="min-w-0 flex-1">
          <TextInput.Prefix inner><TextInput.Icon icon={GlobeIcon} /></TextInput.Prefix>
          <TextInput.Input id="welcome-website" autoFocus inputMode="url" autoComplete="url" value={website} onChange={(event: ChangeEvent<HTMLInputElement>) => onWebsite(event.target.value)} placeholder="yourcompany.com" />
        </TextInput>
        <Button type="submit" size="lg" className="rounded-ws-control-full" disabled={busy || (!website.trim() && !figma.trim())}>Read my site<Button.Icon icon={GoIcon} /></Button>
      </div>
      {showFigma ? (
        <div className="welcome-url" data-quiet>
          <label htmlFor="welcome-figma" className="sr-only">Figma file</label>
          <TextInput size="lg" className="min-w-0 flex-1">
            <TextInput.Prefix inner><TextInput.Icon icon={hi(FigmaIcon)} /></TextInput.Prefix>
            <TextInput.Input id="welcome-figma" value={figma} onChange={(event: ChangeEvent<HTMLInputElement>) => onFigma(event.target.value)} placeholder="figma.com/design/…" />
          </TextInput>
        </div>
      ) : (
        <LinkButton asChild variant="secondary">
          <button type="button" onClick={onToggleFigma} className="inline-flex items-center gap-ws-3"><Hi icon={FigmaIcon} size={14} />Use a Figma file instead</button>
        </LinkButton>
      )}
      <ul className="welcome-reads">
        {READS.map((item) => <li key={item.title}><p>{item.title}</p><span>{item.body}</span></li>)}
      </ul>
    </form>
  );
}

/**
 * The site being read, in view on every step: where the reader is, and what it has found so far. Once the brand is
 * there it says what was read, with a way to read another site.
 */
function ReadStrip({ reading, kit, found, onChange }: { reading: ReadingState; kit: BrandKit | null; found: Found; onChange: () => void }) {
  const failed = Boolean(reading.error) && !reading.busy && !kit;
  const at = Math.max(0, STAGES.indexOf(reading.stage));
  const colors = (kit?.colors ?? found.colors ?? []).slice(0, 5);
  const fonts = kit?.fonts ?? found.fonts ?? [];
  const logo = kit?.logo ?? found.logo;
  const mark = logo?.icon || logo?.primary || null;
  const products = kit?.business.products.length ?? 0;
  const detail = kit
    ? [kit.pages.length ? `${kit.pages.length} ${kit.pages.length === 1 ? "page" : "pages"} read` : "Read", products ? `${products} ${products === 1 ? "product" : "products"}` : null].filter(Boolean).join(" · ")
    : failed ? "Could not read it" : reading.stage;
  return (
    <section className="welcome-strip" aria-label="Your website" data-state={kit ? "ready" : failed ? "failed" : "reading"}>
      <span className="welcome-strip-mark" aria-hidden="true">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {mark ? <img src={mark} alt="" /> : kit ? <Hi icon={Tick02Icon} size={18} /> : failed ? <Hi icon={Alert02Icon} size={18} /> : <Hi icon={Loading03Icon} size={18} className="motion-safe:animate-spin" />}
      </span>
      <div className="min-w-0 flex-1">
        <p className="welcome-strip-host">{reading.host || kit?.name || "Your site"}</p>
        <p className="welcome-strip-stage" aria-live="polite">{detail}</p>
      </div>
      {colors.length || fonts.length ? (
        <div className="welcome-strip-found" aria-hidden="true">
          {colors.length ? <span className="flex">{colors.map((color, index) => <i key={`${color.hex}${index}`} style={{ background: color.hex }} />)}</span> : null}
          {fonts[0] ? <b style={{ fontFamily: `"${fonts[0].family}", var(--font-ws-sans)` }}>{fonts[0].family}</b> : null}
        </div>
      ) : null}
      {kit || failed ? (
        <LinkButton asChild variant="secondary" size="sm"><button type="button" onClick={onChange}>Change</button></LinkButton>
      ) : (
        <ol className="welcome-strip-steps" aria-hidden="true">{STAGES.map((label, index) => <li key={label} data-state={index < at ? "done" : index === at ? "now" : "later"} />)}</ol>
      )}
    </section>
  );
}

/** The signed-in address, quiet, next to the setup menu. Only rendered under Clerk's provider. */
function SignedInEmail() {
  const { user } = useUser();
  const email = user?.primaryEmailAddress?.emailAddress;
  return email ? <span className="truncate text-[13px] leading-[18px] text-[#777169] max-sm:hidden">{email}</span> : null;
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
