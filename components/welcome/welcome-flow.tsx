"use client";

import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { useRouter } from "next/navigation";
import { useClerk, useUser } from "@clerk/nextjs";
import { Button, DropdownMenu, IconButton, InlineAlert, TextInput } from "@wideset/react";
import { FigmaIcon, MoreHorizontalIcon } from "@hugeicons/core-free-icons";
import { hi } from "@/components/hugeicon";
import { Confetti } from "@/components/onboarding-stage";
import { ProductMark } from "@/components/product-mark";
import { AboutStep, AssetsStep, CompetitorsStep, Footer, HeadingOut, HeardStep } from "@/components/onboarding-business";
import { AnswerRows, answerRows } from "@/components/onboarding-bento";
import { WelcomeArt, type WelcomeArtName } from "@/components/welcome/welcome-art";
import type { BrandKit, BusinessProfile } from "@/lib/generate/types";
import { changeBrand, draftKit, finishSetup, resetReading, startReading, useReading } from "@/lib/welcome/reading";

/*
 * The new setup, beside the one in use. It looks the way Audienceful's sign-up does (Robin's screenshots of 27 Dec):
 * everything centred on a white page with our blue and violet glow drifting at its top, a small drawing, a bold heading under it, the step under that in one narrow column,
 * fields with a line, Back and one black button under them. Nothing else on the page but a thin line at the top with
 * the logo, the account and a menu; the number of the step stands on the bottom edge of the step's box.
 *
 * Reading the site is the heart of it and nobody waits for it: it starts with the address and goes on in the background
 * through every step, without a word on the page. The questions, the files and the competitors are filled in
 * meanwhile, and whoever finishes first goes into the app, where a dark pill in the corner says the site is still
 * being read and only making ads waits for it. The steps'
 * questions and what they save are those of the setup in use. Sign-in and sign-up are not part of it.
 */

type Step = "source" | "about" | "assets" | "competitors" | "heard" | "done";
const ORDER: Step[] = ["source", "about", "assets", "competitors", "heard", "done"];
/** The site, three questions, files, competitors, where they heard of Adkin. */
const STEPS = 7;
const MoreIcon = hi(MoreHorizontalIcon);

export function WelcomeFlow({ preview = false, clerk = false, account }: { preview?: boolean; clerk?: boolean; /** An address to show top right where there is no account to read it from, as in a local preview. */ account?: string }) {
  const router = useRouter();
  const reading = useReading();
  const { kit, busy, error } = reading;
  const [step, setStep] = useState<Step>("source");
  const [website, setWebsite] = useState("");
  const [figma, setFigma] = useState("");
  const [showFigma, setShowFigma] = useState(false);
  const [question, setQuestion] = useState(0);
  /** The heading of a step taken over from the setup in use: it says it, this page shows it above the step. */
  const [heading, setHeading] = useState<{ title: string; body?: string } | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);

  // A new step starts at its top.
  useEffect(() => { rootRef.current?.scrollTo(0, 0); }, [step, question]);

  function read() {
    if (!website.trim() && !figma.trim()) return;
    void startReading({ website, figma, preview });
    setQuestion(0);
    setStep("about");
  }

  /** Back to the address field to read another site. Answers to the questions are kept. */
  function changeSite() {
    resetReading();
    setStep("source");
  }

  function finish() {
    finishSetup();
    router.push("/");
  }

  const setBusiness = (next: BusinessProfile) => changeBrand((current) => ({ ...current, business: { ...current.business, goals: next.goals, platforms: next.platforms, sellsTo: next.sellsTo } }));
  const goNext = () => setStep(ORDER[ORDER.indexOf(step) + 1] ?? step);
  function goBack() {
    if (step === "about" && question > 0) return setQuestion(question - 1);
    if (step === "assets") { setQuestion(2); return setStep("about"); }
    setStep(ORDER[ORDER.indexOf(step) - 1] ?? step);
  }

  const brand: BrandKit = draftKit(reading);
  const failed = !kit && Boolean(error) && !busy;
  const name = kit?.name || reading.found.name || reading.host || "your brand";
  const at = step === "source" ? 1 : step === "about" ? 2 + question : step === "assets" ? 5 : step === "competitors" ? 6 : step === "heard" ? 7 : 0;
  const own = step === "source" ? { title: "Add your website" }
    : failed && step !== "about" && step !== "assets" ? { title: "We could not read the site", body: "Try the address again, or another page of the site." }
    : step === "competitors" && !kit ? { title: "Finding your competitors", body: `Still reading ${reading.host || "your site"}. They show up here as soon as it is done.` }
    : step === "done" ? (kit ? { title: `${name} is ready`, body: "Your brand, goal and rules are set. Every ad starts from here." } : { title: "You are set", body: `${reading.host || "Your site"} is still being read. Go in now: making ads opens as soon as it is done.` })
    : null;
  const shown = own ?? heading;
  const art: WelcomeArtName = step === "source" ? "site" : step === "about" ? (["goal", "place", "buyers"] as const)[question] ?? "goal" : step === "assets" ? "files" : step === "competitors" ? "rivals" : step === "heard" ? "heard" : kit ? "ready" : "site";
  const stuck = failed && (step === "competitors" || step === "done");

  return (
    <div ref={rootRef} className="adkin-flow welcome fixed inset-0 z-50 flex flex-col overflow-auto" role="dialog" aria-label="Set up your brand" data-step={step}>
      <div className="welcome-glow" aria-hidden="true"><i /><i /><i /></div>
      <header className="welcome-bar">
        <span className="welcome-logo"><ProductMark />Adkin</span>
        {clerk ? <SignedInEmail /> : account ? <span className="truncate">{account}</span> : null}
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
        <div key={step === "about" ? `about${question}` : step} className="welcome-stack">
          <WelcomeArt name={art} />
          <h1 className="welcome-h1">{shown?.title ?? "\u00a0"}</h1>
          {shown?.body ? <p className="welcome-sub">{shown.body}</p> : null}

          <HeadingOut.Provider value={setHeading}>
            {step === "source" ? (
              <form className="welcome-card" onSubmit={(event) => { event.preventDefault(); read(); }}>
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
                <Button type="submit" className="mt-ws-12" disabled={!website.trim() && !figma.trim()}>Read my site</Button>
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

            {step === "about" ? <div className="welcome-card"><AboutStep business={brand.business} index={question} onChange={setBusiness} onIndex={setQuestion} onBack={goBack} onDone={() => setStep("assets")} /></div> : null}
            {step === "assets" ? <div className="welcome-card"><AssetsStep kit={brand} onChange={changeBrand} onBack={goBack} onNext={goNext} /></div> : null}

            {stuck ? <div className="welcome-card"><InlineAlert status="error" persistent message={error ?? "Could not read the site."} /><Footer onBack={goBack} onNext={changeSite} nextLabel="Try another site" /></div> : null}
            {/* Competitors are suggested from what the site says, so the step waits for the brand; the person does not have to. */}
            {step === "competitors" && kit ? <div className="welcome-card"><CompetitorsStep kit={kit} onChange={changeBrand} onBack={goBack} onNext={goNext} /></div> : null}
            {step === "competitors" && !kit && !failed ? (
              <div className="welcome-card">
                <div className="flex flex-col">
                  {/* The same waiting rows the step itself shows while it asks for suggestions, so one runs into the other. */}
                  <div className="grid gap-ws-5" aria-busy="true" aria-label="Finding competitors">
                    {Array.from({ length: 4 }, (_, index) => <div key={index} className="onboarding-shimmer h-[64px] rounded-[10px]" />)}
                  </div>
                  <Footer onBack={goBack} onNext={goNext} nextLabel="Skip for now" />
                </div>
              </div>
            ) : null}

            {step === "heard" ? <div className="welcome-card"><HeardStep value={brand.business.heardFrom ?? ""} onChange={(heardFrom) => changeBrand((current) => ({ ...current, business: { ...current.business, heardFrom } }))} onBack={goBack} onNext={goNext} /></div> : null}

            {step === "done" && !failed ? (
              <div className="welcome-card">
                <AnswerRows rows={kit ? doneRows(kit) : answerRows(brand.business)} />
                <Footer onBack={goBack} onNext={finish} nextLabel={kit ? "Start making ads" : "Go to Adkin"} />
              </div>
            ) : null}
          </HeadingOut.Provider>

          {/* Which step this is stands on the bottom edge of the box. */}
          {at ? <p className="welcome-step">Step {at} of {STEPS}</p> : null}
        </div>
      </main>

      {/* The last step, as in the setup in use: a short burst of confetti over the whole screen. */}
      {step === "done" && !failed ? <div className="welcome-confetti"><Confetti /></div> : null}

      {/* The foot keeps its height on every step, so the steps do not move up and down between each other. */}
      <p className="welcome-note">{step === "source" ? "Adkin reads what you sell, who buys it and how you look. Every ad is made from that." : null}</p>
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

/** Whose account this is, written out top right beside the three dots. Only rendered under Clerk's provider. */
function SignedInEmail() {
  const { user } = useUser();
  const email = user?.primaryEmailAddress?.emailAddress;
  return email ? <span className="truncate">{email}</span> : null;
}

/** The way out of the account, in the menu behind the three dots. Only rendered under Clerk's provider. */
function SignOutItem() {
  const { signOut } = useClerk();
  return (
    <>
      <DropdownMenu.Separator />
      <DropdownMenu.Item onSelect={() => void signOut({ redirectUrl: "/sign-in" })}>Sign out</DropdownMenu.Item>
    </>
  );
}
