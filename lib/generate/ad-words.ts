import { lineProblem, numberSources, vettedExtras, wordsOf, type Guard } from "@/lib/generate/concept";
import { strayNumbers } from "@/lib/generate/numbers";
import type { BrandKit, GeneratedVariant } from "@/lib/generate/types";
import type { BrandProof } from "@/lib/proof/proofs";
import type { Issue } from "@/lib/render/check";
import { designOf, type AdExtras } from "@/lib/render/design";

/** The last look at what an ad says before it is shown: every number confirmed, no other company, and quotes word for word. */

export type WordRules = { kit: BrandKit | null; /** Everything known about the brand; only confirmed lines count. */ proofs: BrandProof[]; brief: string; guard: Guard };

const plain = (text: string) => text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
const factsOf = (rules: WordRules) => rules.proofs.filter((proof) => proof.verified);
const sourcesOf = (rules: WordRules) => numberSources(rules.kit, factsOf(rules), rules.brief);

/** Does a customer really say this, and is it signed with their name? */
function isSaid(variant: GeneratedVariant, rules: WordRules): boolean {
  const by = designOf(variant).extras.quote;
  const said = plain(variant.headline);
  return factsOf(rules).some((proof) => proof.kind === "quote" && ` ${plain(proof.text)} `.includes(` ${said} `) && plain(proof.person) === plain(by?.name ?? "") && plain(proof.company) === plain(by?.company ?? ""));
}

function issueOf(line: string, sources: string[], guard: Guard): Issue | null {
  const problem = lineProblem(line, sources, guard);
  const short = `“${line.slice(0, 60)}”`;
  if (problem === "number") return { code: "number", message: `${short} uses ${strayNumbers([line], sources)[0]}, which is not among the confirmed numbers.`, blocking: true };
  if (problem === "name") return { code: "name", message: `${short} names another company.`, blocking: true };
  return problem ? { code: "copied", message: `${short} repeats the wording of another company's ad.`, blocking: true } : null;
}

/** What was written for the ad. Who said a quote and where a number comes from are set by the app from the proof itself. */
function writtenExtras(variant: GeneratedVariant): AdExtras {
  const { stat, ...rest } = designOf(variant).extras;
  delete rest.quote;
  return stat ? { ...rest, stat: { ...stat, source: "" } } : rest;
}

export function wordIssues(variant: GeneratedVariant, rules: WordRules): Issue[] {
  const sources = sourcesOf(rules);
  const isQuote = designOf(variant).family === "quote";
  const lines = wordsOf({ headline: isQuote ? "" : variant.headline, body: variant.body, cta: variant.cta, extras: writtenExtras(variant) });
  return [
    ...(isQuote && !isSaid(variant, rules) ? [{ code: "quote" as const, message: "The quote is not among the confirmed quotes with this name.", blocking: true }] : []),
    ...lines.flatMap((line) => issueOf(line, sources, rules.guard) ?? []),
  ];
}

/** The ad without the lines that may not be printed: another headline written for it, no body, fewer points. Null when nothing is left to say. */
export function cleanWords(variant: GeneratedVariant, rules: WordRules): GeneratedVariant | null {
  const design = designOf(variant);
  if (design.family === "quote") return isSaid(variant, rules) ? variant : null;
  const sources = sourcesOf(rules);
  const fine = (line: string) => !lineProblem(line, sources, rules.guard);
  const headline = [variant.headline, ...(variant.lines ?? [])].find(fine);
  if (!headline) return null;
  const { stat } = design.extras;
  if (stat && strayNumbers([stat.figure], sources).length) return null;
  const extras = vettedExtras(design.extras, sources, rules.guard);
  if (stat && !fine(stat.label)) extras.stat = { ...stat, label: "" };
  return { ...variant, headline, body: fine(variant.body) ? variant.body : "", cta: fine(variant.cta) ? variant.cta : "Learn more", design: { ...design, extras } };
}
