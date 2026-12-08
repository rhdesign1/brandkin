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

export const previewSteps = [
  { id: "signup", label: "Sign up" },
  { id: "verify", label: "Verify" },
  { id: "source", label: "Source" },
  { id: "reading", label: "Reading" },
  { id: "logo", label: "Logo" },
  { id: "colors", label: "Colors" },
  { id: "fonts", label: "Fonts" },
  { id: "buttons", label: "Buttons" },
  { id: "visual", label: "Visual" },
  { id: "done", label: "Done" },
] as const;

export const previewStepLabels = previewSteps.map((step) => step.label);

/** Preview crawls and reviews a kit without writing the signed-in account's saved kit. */
export function shouldPersistBrandKit(preview: unknown): boolean {
  return preview !== true;
}
