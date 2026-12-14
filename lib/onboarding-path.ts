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

/** Brand onboarding after the account. The site is read in the background from "source" on; "profile" fills in when it is done. */
export const brandSteps = [
  { id: "source", label: "Source" },
  { id: "about", label: "About you" },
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

/** The step after this one. */
export function nextBrandStep(step: BrandStep): BrandStep | null {
  return brandOrder[brandOrder.indexOf(step) + 1] ?? null;
}

/** The step before this one. */
export function previousBrandStep(step: BrandStep): BrandStep | null {
  return brandOrder[brandOrder.indexOf(step) - 1] ?? null;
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
