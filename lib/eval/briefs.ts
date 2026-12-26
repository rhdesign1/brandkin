/**
 * The fixed test set for comparing versions of the generator: twenty briefs for three brands, covering every ad type and size.
 * A brief that changes is a new brief: give it a new id, so results of different wordings are never mixed.
 */

export type EvalBrand = "own" | "ledgerfen" | "fieldwharf";
export type EvalBrief = { id: string; brand: EvalBrand; type: number; formats: string[]; text: string };

/** Ads made for each brief. */
export const ADS_PER_BRIEF = 2;
/** Made first, to see what a version costs before the rest. */
export const TRIAL = ["own-problem", "own-number", "own-outcome"];

/**
 * Two brands of the first set were invented. Nobody can judge an ad for a company that does not exist against what that
 * company does, so their briefs are neither made nor rated any more. What was made for them stays in the table.
 */
const INVENTED: EvalBrand[] = ["ledgerfen", "fieldwharf"];
export const isLive = (brief: EvalBrief) => !INVENTED.includes(brief.brand);

export const BRIEFS: EvalBrief[] = [
  { id: "own-outcome", brand: "own", type: 1, formats: ["li-1-2-1", "meta-1-1"], text: "Show what a working day looks like once our product has taken over the routine work" },
  { id: "own-problem", brand: "own", type: 7, formats: ["meta-4-5"], text: "Name the problem our buyers put up with today and what it costs them" },
  { id: "own-before", brand: "own", type: 2, formats: ["meta-1-1"], text: "How our buyers work now, beside how they work with us" },
  { id: "own-compare", brand: "own", type: 6, formats: ["li-1-1"], text: "Compare us with getting by on several separate tools" },
  { id: "own-checklist", brand: "own", type: 9, formats: ["li-1-2-1"], text: "What our product covers, for someone who is comparing options" },
  { id: "own-manifesto", brand: "own", type: 11, formats: ["meta-4-5"], text: "One confident line about how this work should be done, with no product details" },
  { id: "own-post", brand: "own", type: 12, formats: ["meta-9-16"], text: "A post by someone who does our buyers' job, about the moment they stopped doing it the old way" },
  { id: "own-number", brand: "own", type: 3, formats: ["li-1-1"], text: "Lead with the strongest number we can prove" },
  { id: "ledgerfen-number", brand: "ledgerfen", type: 3, formats: ["li-1-2-1"], text: "Finance teams that want to close the month faster. Lead with how much sooner our customers finish" },
  { id: "ledgerfen-quote", brand: "ledgerfen", type: 4, formats: ["meta-1-1"], text: "Let a customer say what changed at the end of the month" },
  { id: "ledgerfen-screen", brand: "ledgerfen", type: 5, formats: ["li-1-2-1", "meta-4-5"], text: "Show the close checklist, so a controller sees at a glance what is still open" },
  { id: "ledgerfen-problem", brand: "ledgerfen", type: 7, formats: ["meta-9-16"], text: "Controllers who spend the first week of every month chasing spreadsheets" },
  { id: "ledgerfen-event", brand: "ledgerfen", type: 10, formats: ["li-1-1"], text: "Invite finance leaders to our free online session The four-day close on 21 January 2027" },
  { id: "ledgerfen-logos", brand: "ledgerfen", type: 13, formats: ["li-1-2-1"], text: "Show which companies already close their books with us" },
  { id: "fieldwharf-outcome", brand: "fieldwharf", type: 1, formats: ["meta-4-5", "meta-9-16"], text: "Owners of heating and electrical firms who want fewer empty hours between jobs" },
  { id: "fieldwharf-operator", brand: "fieldwharf", type: 8, formats: ["li-1-1"], text: "A dispatcher's morning when two people call in sick and the day still works out" },
  { id: "fieldwharf-screen", brand: "fieldwharf", type: 5, formats: ["meta-1-1"], text: "Show the day board, where the gaps between jobs are easy to see" },
  { id: "fieldwharf-compare", brand: "fieldwharf", type: 6, formats: ["meta-4-5"], text: "Fieldwharf beside a whiteboard and a group chat" },
  { id: "fieldwharf-partner", brand: "fieldwharf", type: 13, formats: ["li-1-2-1"], text: "Fieldwharf now sends finished jobs straight to Samberry, the invoicing tool" },
  { id: "fieldwharf-before", brand: "fieldwharf", type: 2, formats: ["meta-9-16"], text: "The dispatcher's phone before and after Fieldwharf" },
];

export const briefById = (id: string) => BRIEFS.find((brief) => brief.id === id) ?? null;

/** The briefs that are made and rated: the ones for real brands. */
export const LIVE = BRIEFS.filter(isLive);
