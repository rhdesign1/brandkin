export type AccountStep = "signup" | "signin" | "verify";
export type AccountDestination = "verify" | "signin" | "source" | "library";

/** New accounts go signup → verify → brand. Sign-in is the returning path. */
export function continueAccount(step: AccountStep, hasKit: boolean): Exclude<AccountDestination, "signin"> {
  if (step === "signup") return "verify";
  if (step === "verify") return "source";
  return hasKit ? "library" : "source";
}

export function switchAccount(step: AccountStep): "signin" | "signup" {
  return step === "signup" ? "signin" : "signup";
}

/** Brand onboarding after the account: the site is read in the background while the person answers "about". */
export const brandSteps = [
  { id: "source", label: "Source" },
  { id: "about", label: "About you" },
  { id: "reading", label: "Reading" },
  { id: "profile", label: "Business" },
  { id: "logo", label: "Logo" },
  { id: "colors", label: "Colors" },
  { id: "fonts", label: "Fonts" },
  { id: "buttons", label: "Buttons" },
  { id: "visual", label: "Visual" },
  { id: "assets", label: "Files" },
  { id: "competitors", label: "Competitors" },
  { id: "done", label: "Done" },
] as const;

export type BrandStep = (typeof brandSteps)[number]["id"];

const brandOrder: BrandStep[] = brandSteps.map((step) => step.id);

/** The step after this one. "reading" is only a waiting room: it is skipped once the site is read. */
export function nextBrandStep(step: BrandStep, siteRead: boolean): BrandStep | null {
  if (step === "reading") return siteRead ? "profile" : null;
  const next = brandOrder[brandOrder.indexOf(step) + 1] ?? null;
  if (next === "reading" && siteRead) return "profile";
  return next;
}

/** The step before this one. Back never lands on "reading". */
export function previousBrandStep(step: BrandStep): BrandStep | null {
  const index = brandOrder.indexOf(step);
  if (index <= 0) return null;
  const previous = brandOrder[index - 1];
  return previous === "reading" ? "about" : previous;
}

export const previewSteps = [
  { id: "signup", label: "Sign up" },
  { id: "verify", label: "Verify" },
  ...brandSteps,
] as const;

export const previewStepLabels = previewSteps.map((step) => step.label);

/** Preview crawls and reviews a kit without writing the signed-in account's saved kit. */
export function shouldPersistBrandKit(preview: unknown): boolean {
  return preview !== true;
}
