export type BuildPhase = "frame" | "ground" | "blocks" | "headline" | "copy" | "logo" | "visual" | "review" | "done";

export function phaseLabel(phase: BuildPhase): string {
  if (phase === "frame" || phase === "ground" || phase === "blocks") return "Picking archetype";
  if (phase === "headline" || phase === "copy" || phase === "logo") return "Writing headline";
  if (phase === "visual") return "Generating visual";
  if (phase === "review" || phase === "done") return "Reviewing";
  return "Picking archetype";
}

const ORDER: BuildPhase[] = ["frame", "ground", "blocks", "headline", "copy", "logo", "visual", "review", "done"];

export function phaseAtLeast(phase: BuildPhase, target: BuildPhase): boolean {
  return ORDER.indexOf(phase) >= ORDER.indexOf(target);
}
