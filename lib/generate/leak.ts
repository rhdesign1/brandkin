/**
 * What a reference ad may say to the generator. Only its structure and a general description of its look go on; the
 * advertiser's name, its wording and its numbers never do. Every description passes here first.
 */

export type LeakSource = { company: string; texts: (string | null | undefined)[] };

const wordsOf = (text: string) => text.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean);
const escaped = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Does a text hold four words in a row of the ad's own copy? */
export function sharesWording(text: string, texts: (string | null | undefined)[], run = 4): boolean {
  const said = ` ${wordsOf(text).join(" ")} `;
  return texts.some((source) => {
    const own = wordsOf(source ?? "");
    for (let i = 0; i + run <= own.length; i += 1) {
      if (said.includes(` ${own.slice(i, i + run).join(" ")} `)) return true;
    }
    return false;
  });
}

/** The names an advertiser goes by: "Ramp Inc." is also "Ramp". */
export function namesOf(company: string): string[] {
  const full = company.trim();
  const short = full.replace(/[,\s]+(inc|llc|ltd|gmbh|corp|co|ag|bv|sa|plc|s\.?r\.?o|a\.?s)\.?$/i, "").replace(/\.(com|io|ai|co|app|dev|so)$/i, "").trim();
  return [...new Set([full, short])].filter((name) => name.length > 1).sort((a, b) => b.length - a.length);
}

/** The name as a name: written its own way or in capitals. "Front" is a company, "in front of" is not. */
const nameIn = (name: string) => new RegExp(`(?<![\\p{L}\\p{N}])(?:${escaped(name)}|${escaped(name.toUpperCase())})(?![\\p{L}\\p{N}])`, "gu");

export function namesCompany(text: string, company: string): boolean {
  return namesOf(company).some((name) => nameIn(name).test(text));
}

/**
 * A description of an ad's look, free of the ad itself. The advertiser's name becomes "the brand"; a part that holds a
 * number, quoted words or four words of the ad's copy is left out. Null when nothing safe is left.
 */
export function safeDescription(value: string | null | undefined, source: LeakSource): string | null {
  let text = (value ?? "").replace(/\s+/g, " ").trim();
  if (!text) return null;
  for (const name of namesOf(source.company)) text = text.replace(nameIn(name), "the brand");
  const parts = text.split(/(?<=[.;,])\s+/).filter((part) => !/\d|["“”«»]/.test(part) && !sharesWording(part, source.texts));
  // Wording can also run across two parts that are each fine alone.
  const kept = parts.join(" ").replace(/[,;\s]+$/, "").trim();
  if (wordsOf(kept).length < 3 || sharesWording(kept, source.texts)) return null;
  return kept.slice(0, 400);
}
