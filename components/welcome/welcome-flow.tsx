"use client";

import { useCallback, useEffect, useRef, useState, type ChangeEvent } from "react";
import { useRouter } from "next/navigation";
import { useClerk, useUser } from "@clerk/nextjs";
import { Button, DropdownMenu, IconButton, InlineAlert, TextInput } from "@wideset/react";
import { Alert02Icon, ArrowLeft01Icon, FigmaIcon, Loading03Icon, MoreHorizontalIcon, Tick02Icon } from "@hugeicons/core-free-icons";
import { Hi, hi } from "@/components/hugeicon";
import { ProductMark } from "@/components/product-mark";
import { AboutStep, AssetsStep, CompetitorsStep, HeadingOut, type ReadingState } from "@/components/onboarding-business";
import { AnswerRows, BrandCard, EditPanel, answerRows, type Found, type Panel } from "@/components/onboarding-bento";
import { keepKit } from "@/lib/generate/stored-kit";
import { coerceBrandKit, emptyBusiness, type BrandKit, type BusinessProfile } from "@/lib/generate/types";
import { nextBrandStep, previousBrandStep, type BrandStep } from "@/lib/onboarding-path";

/*
 * The new setup, beside the one in use. It looks the way Audienceful's sign-up does (Robin's screenshots of 27 Dec):
 * everything centred on a white page, the mark, a bold heading under it, the step in one narrow card with a thin line
 * around it, fields with a line, one black button across the card, a quiet link under it. Nothing else on the page but
 * a thin line with the account at the top. Reading the site is the heart of it: while it runs, the site being read
 * stays in view at the foot of the page, and the brand fills in as it is found. The steps and what they save are those
 * of the setup in use. Sign-in and sign-up are not part of it.
 */

/** What the reader does, in the order it does it. The last one ends when the brand arrives. */
const STAGES = ["Opening the homepage", "Reading color, type, and the logo", "Photographing the page", "Opening pricing and product pages", "Working out what you sell and to whom"];
/** The site, three questions, the brand, files, competitors. */
const STEPS = 7;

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
  /** The heading of a step taken over from the setup in use: it says it, this page shows it above the card. */
  const [heading, setHeading] = useState<{ title: string; body?: string } | null>(null);
  const answersRef = useRef(answers);
  answersRef.current = answers;
  const rootRef = useRef<HTMLDivElement>(null);

  // A new step starts at its top.
  useEffect(() => { rootRef.current?.scrollTo(0, 0); }, [step, question]);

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
  const goNext = () => { const following = nextBrandStep(step); if (following) setStep(following); };
  function goBack() {
    if (step === "about" && question > 0) return setQuestion(question - 1);
    if (step === "profile") { setQuestion(2); return setStep("about"); }
    if (step === "done") return setStep("profile");
    const previous = previousBrandStep(step);
    if (previous) setStep(previous);
  }

  const reading: ReadingState = { host: hostOf(kit?.website || website), stage, busy, ready: Boolean(kit), error };
  const business = kit ? kit.business : answers;
  const failed = !kit && Boolean(error) && !busy;
  const name = kit?.name || found.name || reading.host || "your brand";
  const at = step === "source" ? 1 : step === "about" ? 2 + question : step === "profile" ? 5 : step === "assets" ? 6 : step === "competitors" ? 7 : 0;
  const own = step === "source" ? { title: "Add your website" }
    : step === "profile" ? { title: failed ? "We could not read the site" : kit ? `Here's ${name}, as we read it` : `Reading ${reading.host || "your site"}`, body: failed ? "Try the address again, or another page of the site." : kit ? "Check it and fix anything that's off. Every ad is made from this." : "About half a minute. Your brand fills in as it is found." }
    : step === "done" ? { title: `${kit?.name || "Your brand"} is ready`, body: "Your brand, goal and rules are set. Every ad starts from here." }
    : null;
  const shown = own ?? heading;
  // The site being read stays in view from the moment it starts until the brand is there and looked at.
  const pill = step === "about" || (step === "profile" && !kit && !failed);

  return (
    <div ref={rootRef} className="adkin-flow welcome fixed inset-0 z-50 flex flex-col overflow-auto" role="dialog" aria-label="Set up your brand" data-step={step}>
      <header className="welcome-bar">
        <DropdownMenu>
          <DropdownMenu.Trigger asChild>
            <IconButton type="button" icon={MoreIcon} aria-label="Setup options" size="sm" preset="ghost" variant="secondary" />
          </DropdownMenu.Trigger>
          <DropdownMenu.Content align="end">
            {step !== "source" ? <DropdownMenu.Item onSelect={changeSite}>Read a different site</DropdownMenu.Item> : null}
            <DropdownMenu.Item onSelect={() => router.push("/")}>Leave setup</DropdownMenu.Item>
            {clerk ? <SignOutItem /> : null}
          </DropdownMenu.Content>
        </DropdownMenu>
      </header>

      <main className="welcome-main">
        <div key={step === "about" ? `about${question}` : step} className="welcome-stack" data-wide={step === "profile" || undefined}>
          <ProductMark className="welcome-logo" />
          <h1 className="welcome-h1">{shown?.title ?? "\u00a0"}</h1>
          {shown?.body ? <p className="welcome-sub">{shown.body}</p> : null}

          <HeadingOut.Provider value={setHeading}>
            {step === "source" ? (
              <form className="welcome-card" onSubmit={(event) => { event.preventDefault(); void read(); }}>
                {error ? <InlineAlert status="error" persistent message={error} className="mb-ws-9" /> : null}
                <div className="welcome-field">
                  <label htmlFor="welcome-website">Website</label>
                  <TextInput id="welcome-website" autoFocus inputMode="url" autoComplete="url" value={website} onChange={(event: ChangeEvent<HTMLInputElement>) => setWebsite(event.target.value)} placeholder="yourcompany.com" />
                </div>
                {showFigma ? (
                  <div className="welcome-field mt-ws-12">
                    <label htmlFor="welcome-figma">Figma file</label>
                    <TextInput id="welcome-figma" value={figma} onChange={(event: ChangeEvent<HTMLInputElement>) => setFigma(event.target.value)} placeholder="figma.com/design/…" />
                  </div>
                ) : null}
                <Button type="submit" className="mt-ws-12" disabled={busy || (!website.trim() && !figma.trim())}>Read my site</Button>
                {showFigma ? null : (
                  <>
                    <p className="welcome-or">OR</p>
                    <Button type="button" preset="border" variant="secondary" onClick={() => setShowFigma(true)}>
                      <Button.Icon icon={hi(FigmaIcon)} />
                      Use a Figma file
                    </Button>
                  </>
                )}
              </form>
            ) : null}

            {step === "about" ? <div className="welcome-card"><AboutStep business={business} index={question} onChange={setBusinessAnswers} onIndex={setQuestion} onBack={goBack} onDone={() => setStep("profile")} /></div> : null}

            {step === "profile" ? (
              <>
                {failed ? <div className="welcome-card"><InlineAlert status="error" persistent message={error ?? "Could not read the site."} /><Button type="button" className="mt-ws-12" onClick={changeSite}>Try another site</Button></div> : null}
                {failed ? null : <div className="welcome-brand"><BrandCard kit={kit} found={found} website={website} onEdit={kit ? setPanel : undefined} /></div>}
                {failed ? null : <div className="welcome-under"><Button type="button" disabled={!kit} onClick={goNext}>{kit ? "Looks right" : "Reading…"}</Button></div>}
                {kit ? <EditPanel panel={panel} kit={kit} onChange={setKit} onClose={() => setPanel(null)} /> : null}
              </>
            ) : null}

            {kit && step === "assets" ? <div className="welcome-card"><AssetsStep kit={kit} onChange={updateKit} onBack={goBack} onNext={goNext} /></div> : null}
            {kit && step === "competitors" ? <div className="welcome-card"><CompetitorsStep kit={kit} onChange={updateKit} onBack={goBack} onNext={goNext} /></div> : null}

            {kit && step === "done" ? (
              <>
                <div className="welcome-rows"><AnswerRows rows={doneRows(kit)} /></div>
                <div className="welcome-under"><Button type="button" onClick={save}>Start making ads</Button></div>
              </>
            ) : null}
          </HeadingOut.Provider>

          <p className="welcome-below">
            {step === "source" ? null : <button type="button" onClick={goBack}><Hi icon={ArrowLeft01Icon} size={14} />{step === "done" ? "Review again" : "Back"}</button>}
            {step !== "source" && at ? <span aria-hidden="true">·</span> : null}
            {at ? <span>Step {at} of {STEPS}</span> : null}
          </p>
        </div>
      </main>

      {pill ? <ReadPill reading={reading} found={found} /> : step === "source" ? <p className="welcome-note">Adkin reads what you sell, who buys it and how you look. Every ad is made from that.</p> : null}
    </div>
  );
}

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

/**
 * The site being read, at the foot of the page while it runs: whose site, what the reader is doing now, how far along
 * it is, and the colours and type it has found so far.
 */
function ReadPill({ reading, found }: { reading: ReadingState; found: Found }) {
  const failed = Boolean(reading.error) && !reading.busy && !reading.ready;
  const at = reading.ready ? STAGES.length : Math.max(0, STAGES.indexOf(reading.stage));
  const colors = (found.colors ?? []).slice(0, 5);
  const mark = found.logo?.icon || found.logo?.primary || null;
  return (
    <section className="welcome-pill" aria-label="Your website" data-state={reading.ready ? "ready" : failed ? "failed" : "reading"}>
      <span className="welcome-pill-mark" aria-hidden="true">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {mark ? <img src={mark} alt="" /> : reading.ready ? <Hi icon={Tick02Icon} size={16} /> : failed ? <Hi icon={Alert02Icon} size={16} /> : <Hi icon={Loading03Icon} size={16} className="motion-safe:animate-spin" />}
      </span>
      <p className="min-w-0" aria-live="polite">
        <b>{reading.host || "Your site"}</b>
        <span>{reading.ready ? "Read. Your brand is ready to look at." : failed ? "Could not be read" : reading.stage}</span>
      </p>
      {colors.length ? <span className="welcome-pill-found" aria-hidden="true">{colors.map((color, index) => <i key={`${color.hex}${index}`} style={{ background: color.hex }} />)}</span> : null}
      <ol className="welcome-pill-steps" aria-hidden="true">{STAGES.map((label, index) => <li key={label} data-state={index < at ? "done" : index === at ? "now" : "later"} />)}</ol>
    </section>
  );
}

const MoreIcon = hi(MoreHorizontalIcon);

/** Whose account this is, and the way out of it, in the menu behind the three dots. Only rendered under Clerk's provider. */
function SignOutItem() {
  const { user } = useUser();
  const { signOut } = useClerk();
  const email = user?.primaryEmailAddress?.emailAddress;
  return (
    <>
      <DropdownMenu.Separator />
      {email ? <DropdownMenu.Item disabled>{email}</DropdownMenu.Item> : null}
      <DropdownMenu.Item onSelect={() => void signOut({ redirectUrl: "/sign-in" })}>Sign out</DropdownMenu.Item>
    </>
  );
}
